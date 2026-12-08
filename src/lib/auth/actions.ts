"use server";

import { headers } from "next/headers";
import { currentLocale } from "@/i18n/server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { localePath } from "@/lib/seo/urls";
import { connectDb, User } from "@/lib/db";
import { hashPassword, verifyPassword, wasteTimeLikeAVerify } from "./password";
import { createSession, destroySession, readSessionUser } from "./session";
import { parseRememberMeFlag } from "./session-policy";
import { isNextKey, resolveNext } from "./redirects";

/**
 * Locale-aware redirect after an auth step.
 *
 * With `localePrefix: "as-needed"` the bare "/" is a real English page, so a
 * plain `redirect("/")` silently drops a Nepali visitor into English. These
 * go through next-intl's redirect with the request's own locale instead.
 */
export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  /**
   * Signed in, and deliberately still on the same page.
   *
   * Set only when the form carried `inPlace`, which the auth modal sends.
   * A modal that redirected would defeat its own purpose: somebody part
   * way through writing a review, or reading an artwork, would be thrown
   * to the home page and have to find their way back — which is the
   * behaviour the modal exists to avoid. The session is already created
   * by the time this is returned, so the caller only has to refresh.
   */
  ok?: boolean;
};

/**
 * Did this submission come from the modal rather than the auth pages?
 *
 * A plain presence check on a hidden field. It cannot be used to redirect
 * anywhere, so there is nothing here for an open-redirect to get hold of —
 * which is the whole reason `next` is a key from an allowlist rather than
 * a path (see redirects.ts).
 */
function isInPlace(formData: FormData): boolean {
  return formData.get("inPlace") === "1";
}

const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address")
  .toLowerCase();

const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(200, "That password is too long");

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: emailSchema,
  password: passwordSchema,
});

/** One wording for every failed sign-in. Distinguishing "no such account"
 *  from "wrong password" from "that account uses Google" would let anyone
 *  enumerate which addresses are registered. */
const NO_MATCH =
  "Those details did not match an account. If you signed up with Google, use the Google button above.";

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

async function requestMeta() {
  const h = await headers();
  return {
    userAgent: h.get("user-agent") ?? undefined,
    ipAddress:
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      h.get("x-real-ip") ??
      undefined,
  };
}

export async function registerAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { name, email, password } = parsed.data;

  await connectDb();
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    // Deliberately the same wording as a failed login, so this form cannot be
    // used to discover which addresses are registered.
    return { error: "Could not create that account. Try signing in instead." };
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await hashPassword(password),
    role: "CUSTOMER",
  });

  const next = formData.get("next");

  // TODO: send the verification email once the transactional email outbox
  // exists (proposal section 10.5, rule 7). Until then the account is usable
  // but unverified, and emailVerifiedAt stays null.

  const rememberMe = parseRememberMeFlag(formData.get("rememberMe"));
  const meta = await requestMeta();

  await createSession(
    {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    },
    { ...meta, rememberMe },
  );

  // The modal keeps the visitor where they were; everything else goes
  // straight to wherever they were headed when they were asked to sign in.
  if (isInPlace(formData)) return { ok: true };
  redirect(resolveNext(next, await currentLocale()));
}

export async function loginAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { email, password } = parsed.data;
  await connectDb();
  const user = await User.findOne({ email }).lean();

  if (!user || user.deletedAt) {
    // Spend comparable time to a real verify so the response time does not
    // reveal whether the address exists.
    await wasteTimeLikeAVerify();
    return { error: NO_MATCH };
  }

  // An account created through Google has no password hash at all. The
  // wording is identical to a wrong password on purpose: a distinct message
  // here would confirm that the address is registered.
  if (!user.passwordHash) {
    await wasteTimeLikeAVerify();
    return { error: NO_MATCH };
  }

  if (!(await verifyPassword(user.passwordHash, password))) {
    return { error: NO_MATCH };
  }

  const rememberMe = parseRememberMeFlag(formData.get("rememberMe"));
  const meta = await requestMeta();

  await createSession(
    {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    },
    { ...meta, rememberMe },
  );

  if (isInPlace(formData)) return { ok: true };

  const locale = await currentLocale();

  // A requested destination wins, for staff as well: an administrator who
  // followed a link to their own order should land on the order, not be
  // diverted into the admin because of their role.
  const next = formData.get("next");
  if (isNextKey(next)) redirect(resolveNext(next, locale));

  redirect(localePath(locale, user.role === "CUSTOMER" ? "/" : "/admin"));
}

export async function logoutAction(): Promise<void> {
  const locale = await currentLocale();
  await destroySession();
  redirect(localePath(locale, "/"));
}

export async function getSession() {
  // Read-only. Every caller is a page render deciding what to show, and
  // rotating the refresh token during a render throws.
  return readSessionUser();
}
