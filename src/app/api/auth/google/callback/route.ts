import { cookies, headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { connectDb, User } from "@/lib/db";
import { exchangeCode, googleConfig, OAUTH_COOKIES } from "@/lib/auth/google";
import { createSession } from "@/lib/auth/session";
import { isNextKey, resolveNext } from "@/lib/auth/redirects";
import { defaultLocale, locales, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";

/**
 * Google sign-in callback.
 *
 * Everything that can fail here fails towards the login page with a short
 * reason code rather than a stack trace: the visitor is mid-sign-in and
 * needs somewhere to go, and the detail belongs in the server log.
 */

function clearFlowCookies(jar: Awaited<ReturnType<typeof cookies>>) {
  for (const name of Object.values(OAUTH_COOKIES)) jar.delete(name);
}

export async function GET(request: NextRequest) {
  const jar = await cookies();

  const storedLocale = jar.get(OAUTH_COOKIES.locale)?.value;
  const locale: Locale = locales.includes(storedLocale as Locale)
    ? (storedLocale as Locale)
    : defaultLocale;

  const loginPath = localePath(locale, "/login");
  const fail = (reason: string) => {
    clearFlowCookies(jar);
    return NextResponse.redirect(
      new URL(`${loginPath}?error=${reason}`, request.nextUrl.origin),
    );
  };

  const config = await googleConfig();
  if (!config) return fail("google_unavailable");

  const params = request.nextUrl.searchParams;

  // The visitor pressed "cancel" on Google's consent screen. Not an error
  // worth shouting about — send them back quietly.
  if (params.get("error")) return fail("cancelled");

  const code = params.get("code");
  const state = params.get("state");
  const expectedState = jar.get(OAUTH_COOKIES.state)?.value;
  const verifier = jar.get(OAUTH_COOKIES.verifier)?.value;

  // The CSRF check. Without it an attacker can hand the victim a callback URL
  // carrying the attacker's code and sign the victim into the attacker's
  // account. Both halves must be present and equal.
  if (!code || !state || !expectedState || state !== expectedState) {
    return fail("state_mismatch");
  }
  if (!verifier) return fail("state_mismatch");

  let identity;
  try {
    identity = await exchangeCode(config, { code, codeVerifier: verifier });
  } catch (error) {
    console.error("[auth/google] exchange failed", error);
    return fail("google_failed");
  }

  await connectDb();

  // Match on the Google subject first. The email can change on a Google
  // account; `sub` cannot, so matching on email alone would strand a visitor
  // with a new account after they rename their address.
  let user = await User.findOne({ googleId: identity.googleId });

  if (!user) {
    const byEmail = await User.findOne({ email: identity.email });

    if (byEmail) {
      // An existing password account with the same address. Linking is safe
      // here and only here: Google has asserted the address is verified, so
      // whoever is signing in demonstrably controls it.
      byEmail.googleId = identity.googleId;
      byEmail.emailVerifiedAt ??= new Date();
      byEmail.avatarUrl ??= identity.picture ?? null;
      await byEmail.save();
      user = byEmail;
    } else {
      user = await User.create({
        email: identity.email,
        name: identity.name,
        googleId: identity.googleId,
        avatarUrl: identity.picture ?? null,
        // Google has already verified it, so there is nothing to send.
        emailVerifiedAt: new Date(),
        // No passwordHash at all. They can set one later through the password
        // reset flow, which is the same thing as "choose a password".
        role: "CUSTOMER",
      });
    }
  }

  if (user.deletedAt) return fail("account_closed");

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

  const next = jar.get(OAUTH_COOKIES.next)?.value;
  clearFlowCookies(jar);

  // A key from the allowlist, resolved to this locale's path — never a path
  // taken from the query string. See the note in ../route.ts.
  const destination = isNextKey(next)
    ? resolveNext(next, locale)
    : user.role === "CUSTOMER"
      ? localePath(locale, "/")
      : localePath(locale, "/admin");

  return NextResponse.redirect(new URL(destination, request.nextUrl.origin));
}
