"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { Locale } from "@/i18n/routing";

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

const inquirySchema = z.object({
  artworkId: z.string().optional(),
  type: z.enum(["PRICE_REQUEST", "OFFER", "COMMISSION", "GENERAL"]),
  name: z.string().trim().min(1, "Name is required").max(120),
  email,
  phone: z.string().trim().max(40).optional(),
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
  website: z.string().max(0).optional(),
});

const waitlistSchema = z.object({
  email,
  artworkId: z.string().optional(),
  themeId: z.string().optional(),
  locale: z.enum(["en", "ne"]).default("en"),
});

/**
 * Crude in-process rate limit.
 *
 * Adequate for a single instance and enough to stop casual form spam. It does
 * NOT survive a restart or work across instances — before this goes behind
 * more than one server it needs moving to the database or a shared store.
 */
const recent = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

async function rateLimited(): Promise<boolean> {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "unknown";

  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  recent.set(ip, hits);

  // Keep the map from growing without bound on a long-running process.
  if (recent.size > 5000) {
    for (const [key, times] of recent) {
      if (times.every((t) => now - t >= WINDOW_MS)) recent.delete(key);
    }
  }

  return hits.length > MAX_PER_WINDOW;
}

export async function submitInquiryAction(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const parsed = inquirySchema.safeParse({
    artworkId: formData.get("artworkId") || undefined,
    type: formData.get("type"),
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    message: formData.get("message") || undefined,
    offerNpr: formData.get("offerNpr") || undefined,
    website: formData.get("website") || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  // Honeypot filled: accept silently so the bot does not learn it was caught.
  if (parsed.data.website) return { ok: true };

  if (await rateLimited()) {
    return { error: "Too many messages just now. Please try again shortly." };
  }

  const data = parsed.data;

  await prisma.inquiry.create({
    data: {
      type: data.type,
      status: "NEW",
      artworkId: data.artworkId || null,
      name: data.name,
      email: data.email,
      phone: data.phone,
      message: data.message,
      offerNpr: data.offerNpr?.toString(),
    },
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

  if (await rateLimited()) {
    return { error: "Too many requests just now. Please try again shortly." };
  }

  const { email: address, artworkId, themeId, locale } = parsed.data;

  // Signing up twice for the same thing is a no-op rather than an error. The
  // visitor's intent is already recorded, and telling them off for it serves
  // nobody.
  const existing = await prisma.waitlist.findFirst({
    where: {
      email: address,
      artworkId: artworkId || null,
      themeId: themeId || null,
    },
  });

  if (!existing) {
    await prisma.waitlist.create({
      data: {
        email: address,
        artworkId: artworkId || null,
        themeId: themeId || null,
        locale: (locale as Locale) === "ne" ? "NE" : "EN",
      },
    });
  }

  return { ok: true };
}
