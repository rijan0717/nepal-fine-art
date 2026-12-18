"use server";

import { z } from "zod";
import { consumeByIp, RULES } from "@/lib/security/rate-limit";
import { connectDb, Inquiry, Waitlist } from "@/lib/db";
import { storeCommissionReference } from "./references";
import { looksLikePhoneNumber } from "@/lib/forms/phone";

/**
 * Lead capture: enquiries, offers, commissions and waitlists.
 *
 * These are what make a sold piece useful rather than a dead end
 * (proposal section 5.1), and what a price-on-request piece exists for
 * (section 5.6). Everything here is public and unauthenticated, so each
 * action validates strictly and rate-limits by IP.
 */

export type InquiryState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const email = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address")
  .toLowerCase();

/** A commission brief carries more than a message: a working title, the
 *  size the client has in mind, a budget and a date. These are optional —
 *  an enquiry that only says "something for the hallway" is still worth
 *  having — but asking for them halves the back-and-forth. */
const briefFields = {
  briefSubject: z.string().trim().max(200).optional(),
  widthCm: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => toPositiveNumber(v)),
  heightCm: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => toPositiveNumber(v)),
  budgetNpr: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => toPositiveNumber(v)),
  deadline: z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (!v) return undefined;
      const date = new Date(v);
      return Number.isNaN(date.getTime()) ? undefined : date;
    }),
};

function toPositiveNumber(v: string | number | undefined): number | undefined {
  if (v === undefined || v === "" || v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const inquirySchema = z.object({
  artworkId: z.string().optional(),
  type: z.enum(["PRICE_REQUEST", "OFFER", "COMMISSION", "GENERAL"]),
  ...briefFields,
  name: z.string().trim().min(1, "Name is required").max(120),
  email,
  /**
   * Required, as of this change.
   *
   * The gallery answers most enquiries by telephone — a message with no
   * number is one somebody has to chase by email and often never hears
   * back about. Not held to the Nepali pattern the shop uses at
   * checkout: a courier has to ring THAT number, where this one only has
   * to reach whoever is asking, and collectors write from abroad.
   */
  phone: z
    .string()
    .trim()
    .min(1, "A phone number is required")
    .max(40)
    .refine(
      looksLikePhoneNumber,
      "Enter a number the gallery can ring, with its country code if it is not Nepali",
    ),
  message: z.string().trim().max(4000).optional(),
  offerNpr: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "" || v === null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    }),
  // Honeypot. A real person never fills this in because it is hidden; a bot
  // fills every field it finds. Cheaper and less hostile than a captcha.
  // Accepts anything on purpose. `max(0)` made the parse fail first, so the
  // branch below never ran and the refusal came back as a validation error
  // naming this field — which tells a bot exactly what caught it.
  website: z.string().optional(),
});

const waitlistSchema = z.object({
  email,
  artworkId: z.string().optional(),
  themeId: z.string().optional(),
  locale: z.enum(["en", "ne"]).default("en"),
});

export async function submitInquiryAction(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const parsed = inquirySchema.safeParse({
    artworkId: formData.get("artworkId") || undefined,
    type: formData.get("type"),
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    message: formData.get("message") || undefined,
    offerNpr: formData.get("offerNpr") || undefined,
    briefSubject: formData.get("briefSubject") || undefined,
    widthCm: formData.get("widthCm") || undefined,
    heightCm: formData.get("heightCm") || undefined,
    budgetNpr: formData.get("budgetNpr") || undefined,
    deadline: formData.get("deadline") || undefined,
    website: formData.get("website") || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  // Honeypot filled: accept silently so the bot does not learn it was caught.
  if (parsed.data.website) return { ok: true };

  if ((await consumeByIp(RULES.publicForm)).limited) {
    return { error: "Too many messages just now. Please try again shortly." };
  }

  const data = parsed.data;

  /**
   * Reference photographs, for a commission brief only.
   *
   * Stored privately and keyed, never URL'd — see lib/inquiries/references.
   * Processed AFTER the rate limit, so an upload cannot be used to make the
   * gallery do image work it has not agreed to, and a failed file is
   * skipped rather than losing the whole brief: the words matter more than
   * the attachment.
   */
  const referenceKeys: string[] = [];
  if (data.type === "COMMISSION") {
    const files = formData
      .getAll("references")
      .filter((f): f is File => f instanceof File && f.size > 0)
      .slice(0, 3);

    for (const file of files) {
      const stored = await storeCommissionReference(file);
      if (stored) referenceKeys.push(stored);
    }
  }

  await connectDb();
  await Inquiry.create({
    type: data.type,
    status: "NEW",
    artwork: data.artworkId || null,
    name: data.name,
    email: data.email,
    phone: data.phone,
    message: data.message,
    offerNpr: data.offerNpr,
    briefSubject: data.briefSubject,
    widthCm: data.widthCm,
    heightCm: data.heightCm,
    budgetNpr: data.budgetNpr,
    deadline: data.deadline,
    referenceKeys,
  });

  // TODO: notify the gallery through the transactional outbox once it exists
  // (proposal section 10.5, rule 7).

  return { ok: true };
}

export async function joinWaitlistAction(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const parsed = waitlistSchema.safeParse({
    email: formData.get("email"),
    artworkId: formData.get("artworkId") || undefined,
    themeId: formData.get("themeId") || undefined,
    locale: formData.get("locale") || "en",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  if ((await consumeByIp(RULES.publicForm)).limited) {
    return { error: "Too many requests just now. Please try again shortly." };
  }

  const { email: address, artworkId, themeId, locale } = parsed.data;

  // Signing up twice for the same thing is a no-op rather than an error. The
  // visitor's intent is already recorded, and telling them off for it serves
  // nobody.
  await connectDb();

  // The unique index on (email, artwork, theme) makes a repeat signup a
  // duplicate-key error rather than a second row, so it is simply ignored.
  try {
    await Waitlist.create({
      email: address,
      artwork: artworkId || null,
      theme: themeId || null,
      locale,
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
  }

  return { ok: true };
}
