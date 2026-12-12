import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { googleCredentials } from "@/lib/integrations/config";

/**
 * Google sign-in, implemented directly against Google's OpenID Connect
 * endpoints.
 *
 * No auth framework: the site already owns its own session handling
 * (`session.ts` — rotating refresh tokens with reuse detection), and dropping
 * NextAuth on top would mean running two session systems side by side and
 * choosing which one the admin guards trust. Google is only ever used to
 * establish *who the visitor is*; from that point on they carry an ordinary
 * session issued by this application.
 *
 * The flow is authorization code + PKCE. PKCE is not strictly required for a
 * confidential client holding a secret, but it costs one hash and removes a
 * whole class of code-interception attack, so there is no reason not to.
 */

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

/** Google's signing keys, fetched once and cached by `jose`. */
const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Cookies carrying the in-flight OAuth attempt. Named here rather than in
 *  the route files so the start and the callback cannot drift apart. */
export const OAUTH_COOKIES = {
  state: "nfa_oauth_state",
  verifier: "nfa_oauth_verifier",
  locale: "nfa_oauth_locale",
  next: "nfa_oauth_next",
} as const;

export type GoogleIdentity = {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
};

export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

/**
 * Configuration, or null when Google sign-in is not set up.
 *
 * Returning null rather than throwing is deliberate: a deployment without
 * Google credentials is a perfectly valid deployment, and it should hide
 * the button rather than crash the login page.
 *
 * Async because the credentials are whatever the gallery entered under
 * Keys and services, falling back to the environment — so this is a
 * database read, not a look at process.env. Both callers already await
 * something; the sign-in pages are server components and the OAuth
 * handlers are route handlers.
 */
export async function googleConfig(): Promise<GoogleConfig | null> {
  const credentials = await googleCredentials();
  if (!credentials) return null;

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    ...credentials,
    // Must match a redirect URI registered in the Google Cloud console
    // exactly, including the scheme and any trailing path. The admin
    // screen prints this string for exactly that reason.
    redirectUri: `${origin}/api/auth/google/callback`,
  };
}

/** Whether to render the button. */
export async function isGoogleEnabled(): Promise<boolean> {
  return (await googleConfig()) !== null;
}

/** URL-safe random, used for the state and the PKCE verifier. */
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function authorizationUrl(
  config: GoogleConfig,
  { state, codeChallenge }: { state: string; codeChallenge: string },
): string {
  const url = new URL(AUTH_ENDPOINT);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Ask for the account chooser every time. Silently reusing whichever Google
  // account the browser happens to be signed into is a common way for people
  // to end up with a duplicate account they did not mean to create.
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

/**
 * Exchanges the authorization code for an ID token and verifies it.
 *
 * The ID token is verified against Google's published keys rather than
 * trusted because it arrived over TLS from the token endpoint. The signature,
 * the issuer and the audience are all checked; an unverified email is
 * rejected outright, because accepting one would let anyone who can register
 * an unverified Google address take over an account at this site by email
 * match alone.
 */
export async function exchangeCode(
  config: GoogleConfig,
  { code, codeVerifier }: { code: string; codeVerifier: string },
): Promise<GoogleIdentity> {
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed: ${response.status}`);
  }

  const { id_token: idToken } = (await response.json()) as {
    id_token?: string;
  };
  if (!idToken) throw new Error("Google returned no id_token");

  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: ISSUERS,
    audience: config.clientId,
  });

  const sub = payload.sub;
  const email = typeof payload.email === "string" ? payload.email : undefined;

  if (!sub || !email) throw new Error("Google id_token is missing sub or email");
  if (payload.email_verified !== true) {
    throw new Error("Google account email is not verified");
  }

  return {
    googleId: sub,
    email: email.toLowerCase(),
    emailVerified: true,
    name:
      (typeof payload.name === "string" && payload.name.trim()) ||
      email.split("@")[0],
    picture: typeof payload.picture === "string" ? payload.picture : undefined,
  };
}
