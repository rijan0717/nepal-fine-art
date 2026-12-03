"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { currentLocale } from "@/i18n/server";
import { z } from "zod";
import { consumeByIp, RULES } from "@/lib/security/rate-limit";
import { enqueueEmail } from "@/lib/email/outbox";
import { connectDb, User, VerificationToken } from "@/lib/db";
import { hashPassword } from "./password";
import { createSession, destroyAllSessions } from "./session";
import { absoluteUrl, localePath } from "@/lib/seo/urls";

/**
 * Password reset.
 *
 * Two steps: request a link, then use it. The token is 256 bits of random
 * stored as a SHA-256 hash, so the database never holds anything that can be
 * used to take over an account — the same reasoning as refresh tokens in
 * session.ts, and for the same reason SHA-256 rather than Argon2 is correct
 * (there is no low-entropy secret to brute force).
 *
 * The link is handed to the transactional outbox (proposal section 10.5,
 * rule 7) rather than sent inline, so a mail outage cannot make the request
 * hang or fail. Whether it actually reaches an inbox depends on the
 * configured transport — with none configured it is written to the server
 * log, which is how the link is reachable in development.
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
  if ((await consumeByIp(RULES.passwordReset)).limited) return { ok: true };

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

    const link = `${absoluteUrl(locale, "/reset-password")}?token=${raw}`;

    // No dedupe key: asking for a second link is a legitimate thing to do,
    // and the token issued above has already invalidated the previous one.
    // The rate limit at the top of this action is what stops it being
    // abused. In development the log transport prints the link.
    await enqueueEmail({
      to: email,
      template: "PASSWORD_RESET",
      locale,
      payload: { link, expiresInHours: Math.round(TOKEN_TTL_MS / 3_600_000) },
    });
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

  redirect(localePath(await currentLocale(), "/"));
}
