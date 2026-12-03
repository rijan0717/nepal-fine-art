import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Authentication for scheduler-driven endpoints.
 *
 * A shared secret rather than a session, because the caller is a machine.
 * Two rules hold for every route that uses this:
 *
 *   1. **Closed by default.** With `CRON_SECRET` unset or too short, nothing
 *      is authorised. An endpoint that mutates stock or sends mail must
 *      never be open because a variable was forgotten.
 *
 *   2. **Compared in constant time.** A plain `===` on a secret leaks it one
 *      byte at a time to anyone who can measure the response.
 */
export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;

  const header = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;

  const offered = Buffer.from(header.slice(prefix.length));
  const expected = Buffer.from(secret);

  // Length first: timingSafeEqual throws on a mismatch, and the length of
  // the offered value is not itself the secret.
  if (offered.length !== expected.length) return false;
  return timingSafeEqual(offered, expected);
}
