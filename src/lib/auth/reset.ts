"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDb, User, VerificationToken } from "@/lib/db";
import { hashPassword } from "./password";
import { createSession, destroyAllSessions } from "./session";

/**
 * Password reset.
 *
 * Two steps: request a link, then use it. The token is 256 bits of random
 * stored as a SHA-256 hash, so the database never holds anything that can be
 * used to take over an account — the same reasoning as refresh tokens in
 * session.ts, and for the same reason SHA-256 rather than Argon2 is correct
 * (there is no low-entropy secret to brute force).
 *
 * DELIVERY IS NOT IMPLEMENTED. There is no transactional email yet (proposal
 * section 10.5, rule 7), so `requestPasswordResetAction` logs the link in
 * development and otherwise does nothing with it. The flow is complete and
 * correct up to the point of sending; wiring it to the outbox is one call.
 */

export type ResetState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const TOKEN_TTL_MS = 60 * 60 * 1000; // One hour.

const requestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .toLowerCase(),
  locale: z.enum(["en", "ne"]).default("en"),
});

const resetSchema = z
  .object({
    token: z.string().min(1),
    password: z
      .string()
      .min(10, "Use at least 10 characters")
      .max(200, "That password is too long"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Those passwords do not match",
  });

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/** Crude in-process rate limit, matching the one in lib/inquiries/actions.ts.
 *  Does not survive a restart or span instances — see the known issues list. */
const recent = new Map<string, number[]>();
const WINDOW_MS = 60 * 60 * 1000;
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
  return hits.length > MAX_PER_WINDOW;
}

export async function requestPasswordResetAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const parsed = requestSchema.safeParse({
    email: formData.get("email"),
    locale: formData.get("locale") || "en",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  // Rate limited, unknown address, closed account — every path below returns
  // the same `ok`. Saying "no account with that email" here would undo the
  // care taken in registerAction and loginAction not to reveal which
  // addresses are registered.
  if (await rateLimited()) return { ok: true };

  const { email, locale } = parsed.data;

  await connectDb();
  const user = await User.findOne({ email });

  if (user && !user.deletedAt) {
    const raw = randomBytes(32).toString("base64url");

    // One live reset at a time. An old link stops working the moment a new
    // one is requested, which is what someone who requested a second link
    // expects, and it limits how many valid tokens can be in flight.
    await VerificationToken.updateMany(
      { user: user._id, purpose: "PASSWORD_RESET", usedAt: null },
      { $set: { usedAt: new Date() } },
    );

    await VerificationToken.create({
      user: user._id,
      tokenHash: hashToken(raw),
      purpose: "PASSWORD_RESET",
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    });

    const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const path = locale === "ne" ? "/ne/naya-password" : "/en/reset-password";
    const link = `${origin}${path}?token=${raw}`;

    // TODO: hand this to the transactional email outbox. Until that exists
    // the link is only reachable from the development log, which is why this
    // is explicitly gated on NODE_ENV rather than left as a stray console
    // call that would leak reset links into production logs.
    if (process.env.NODE_ENV !== "production") {
      console.log(`[auth/reset] password reset link for ${email}: ${link}`);
    }
  }

  return { ok: true };
}

/** Whether a token is live, for deciding what the reset page should render. */
export async function isResetTokenValid(raw: string): Promise<boolean> {
  if (!raw) return false;
  await connectDb();
  const token = await VerificationToken.findOne({
    tokenHash: hashToken(raw),
    purpose: "PASSWORD_RESET",
    usedAt: null,
  }).lean();
  return Boolean(token && token.expiresAt > new Date());
}

export async function resetPasswordAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { token: raw, password } = parsed.data;

  await connectDb();

  // Claim the token and mark it used in one atomic update. Two submissions
  // racing — a double-click, or a link opened twice — must not both succeed,
  // and `usedAt: null` in the filter is what guarantees only one does.
  const token = await VerificationToken.findOneAndUpdate(
    {
      tokenHash: hashToken(raw),
      purpose: "PASSWORD_RESET",
      usedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { usedAt: new Date() } },
  );

  if (!token) {
    return {
      error: "That reset link has expired or has already been used. Request a new one.",
    };
  }

  const user = await User.findById(token.user);
  if (!user || user.deletedAt) {
    return { error: "That reset link is no longer valid." };
  }

  user.passwordHash = await hashPassword(password);
  await user.save();

  // Everything signed in with the old password is now suspect: if the reset
  // was triggered because the account was compromised, leaving those sessions
  // alive would defeat the whole exercise.
  await destroyAllSessions(String(user._id));

  const h = await headers();
  await createSession(
    {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role as "CUSTOMER" | "TRANSLATOR" | "EDITOR" | "ADMIN",
    },
    {
      userAgent: h.get("user-agent") ?? undefined,
      ipAddress:
        h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        h.get("x-real-ip") ??
        undefined,
    },
  );

  redirect("/");
}
