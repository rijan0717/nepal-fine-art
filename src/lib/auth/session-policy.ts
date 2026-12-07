/**
 * Session lifetime policy for standard vs "Remember me" sign-ins.
 *
 * Kept pure (no `server-only`, cookies, or database imports) so unit tests
 * verify cookie expiry and TTL bounds directly.
 */

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REMEMBER_ME_TTL_DAYS = 30;
export const EPHEMERAL_SESSION_HOURS = 12;

export type SessionPolicy = {
  /** Whether the session persists on disk across browser restarts. */
  persistent: boolean;
  /** Database session expiration timestamp. */
  expiresAt: Date;
  /** Refresh cookie `expires` attribute; `undefined` issues a browser session cookie. */
  refreshCookieExpires: Date | undefined;
  /** Access cookie `maxAge` attribute; `undefined` issues a browser session cookie. */
  accessCookieMaxAge: number | undefined;
};

export function parseRememberMeFlag(raw: unknown): boolean {
  return raw === true || raw === "on" || raw === "true" || raw === "1";
}

export function computeSessionPolicy(
  rememberMe: boolean,
  nowMs = Date.now(),
): SessionPolicy {
  if (rememberMe) {
    const expiresAt = new Date(nowMs + REMEMBER_ME_TTL_DAYS * 86_400_000);
    return {
      persistent: true,
      expiresAt,
      refreshCookieExpires: expiresAt,
      accessCookieMaxAge: ACCESS_TTL_SECONDS,
    };
  }

  return {
    persistent: false,
    expiresAt: new Date(nowMs + EPHEMERAL_SESSION_HOURS * 3_600_000),
    refreshCookieExpires: undefined,
    accessCookieMaxAge: undefined,
  };
}
