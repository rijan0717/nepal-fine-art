import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  authorizationUrl,
  googleConfig,
  OAUTH_COOKIES,
  pkceChallenge,
  randomToken,
} from "@/lib/auth/google";
import { defaultLocale, locales, type Locale } from "@/i18n/routing";

/**
 * Starts Google sign-in.
 *
 * Lives under /api so the next-intl middleware does not try to prefix it with
 * a locale (see the matcher in proxy.ts). The locale the visitor was
 * browsing in is therefore carried in a cookie rather than the path, so the
 * callback can return them to the right language.
 */

/** Ten minutes is far longer than a sign-in takes and short enough that a
 *  stale state cannot sit in the jar waiting to be replayed. */
const TTL_SECONDS = 600;

export async function GET(request: NextRequest) {
  const config = await googleConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Google sign-in is not configured on this deployment." },
      { status: 501 },
    );
  }

  const params = request.nextUrl.searchParams;

  const requested = params.get("locale");
  const locale: Locale = locales.includes(requested as Locale)
    ? (requested as Locale)
    : defaultLocale;

  // Only ever a path on this site. An absolute URL here would turn the
  // callback into an open redirect.
  const requestedNext = params.get("next") ?? "";
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "";

  const state = randomToken();
  const verifier = randomToken();

  const jar = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // `lax` rather than `strict`: the callback arrives as a top-level
    // navigation from Google, and `strict` would withhold these cookies on
    // exactly that request, breaking every sign-in.
    sameSite: "lax" as const,
    path: "/",
    maxAge: TTL_SECONDS,
  };

  jar.set(OAUTH_COOKIES.state, state, options);
  jar.set(OAUTH_COOKIES.verifier, verifier, options);
  jar.set(OAUTH_COOKIES.locale, locale, options);
  jar.set(OAUTH_COOKIES.next, next, options);

  return NextResponse.redirect(
    authorizationUrl(config, {
      state,
      codeChallenge: pkceChallenge(verifier),
    }),
  );
}
