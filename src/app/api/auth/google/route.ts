import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  authorizationUrl,
  googleConfig,
  OAUTH_COOKIES,
  pkceChallenge,
  randomToken,
} from "@/lib/auth/google";
import { isNextKey } from "@/lib/auth/redirects";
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

  /**
   * A KEY from the allowlist in redirects.ts, never a path.
   *
   * This used to accept anything starting with one slash and not two,
   * which is the usual half-fix and is not enough: the URL parser treats a
   * backslash as a slash, so `/\evil.example` passes that test and the
   * `new URL()` in the callback resolves it to `https://evil.example` — an
   * open redirect wearing the gallery's own address, which is exactly what
   * a phishing link wants. The email sign-in path has used the key
   * allowlist from the start, for this reason; this is now the same thing,
   * and it is locale-correct for free.
   */
  const requestedNext = params.get("next");
  const next = isNextKey(requestedNext) ? requestedNext : "";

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
