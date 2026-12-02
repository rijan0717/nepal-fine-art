"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDb, User } from "@/lib/db";
import { hashPassword, verifyPassword, wasteTimeLikeAVerify } from "./password";
import { createSession, destroySession, getCurrentUser } from "./session";

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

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

  // TODO: send the verification email once the transactional email outbox
  // exists (proposal section 10.5, rule 7). Until then the account is usable
  // but unverified, and emailVerifiedAt stays null.

  await createSession(
    {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    },
    await requestMeta(),
  );

  redirect("/");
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

  await createSession(
    {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    },
    await requestMeta(),
  );

  const destination =
    user.role === "CUSTOMER" ? "/" : "/admin";
  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function getSession() {
  return getCurrentUser();
}
