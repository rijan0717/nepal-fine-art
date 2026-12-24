import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { connectDb, RateLimit } from "@/lib/db";

/**
 * Rate limiting, shared.
 *
 * The earlier version was a module-level Map. That is fine on one process and
 * worthless behind two: each instance counts separately, so N instances means
 * N times the allowance, and a restart wipes the record entirely. This keeps
 * the counter in MongoDB, where every instance sees the same number.
 *
 * The write is a single upsert with `$inc`. There is no read-then-write, so
 * two requests arriving in the same millisecond cannot both read "4 so far"
 * and both be allowed through.
 *
 * If the database is unreachable the call FAILS OPEN — a visitor is not shown
 * an error because a counter could not be written. That is the right trade
 * for a contact form; anything where failing open is unacceptable should
 * check `degraded` on the result and decide for itself.
 */

export type RateLimitResult = {
  /** True when the caller has exceeded the allowance and should be refused. */
  limited: boolean;
  /** Requests left in this window. Zero once limited. */
  remaining: number;
  /** True when the counter could not be read or written at all. */
  degraded: boolean;
  /** When the current window ends. */
  resetAt: Date;
};

export type RateLimitRule = {
  /** Namespace, so two features cannot share a counter by accident. */
  name: string;
  /** Requests permitted per window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
};

/**
 * The caller's IP, as far as it can be known.
 *
 * `x-forwarded-for` is attacker-controlled unless a proxy you own overwrites
 * it. TRUSTED_PROXY_HOPS says how many entries at the END of that list were
 * appended by infrastructure you control; the address immediately before them
 * is the furthest one an attacker cannot forge. Left unset, the leftmost
 * entry is used, which is correct for a single reverse proxy and is the
 * common default.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");

  if (forwarded) {
    const chain = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0);

    if (Number.isInteger(hops) && hops > 0 && chain.length >= hops) {
      return chain[chain.length - hops] ?? "unknown";
    }
    if (chain[0]) return chain[0];
  }

  return h.get("x-real-ip")?.trim() || "unknown";
}

/** Hashed so raw IP addresses are not stored. The counter only needs to tell
 *  one caller from another, never to identify them. */
function bucketKey(rule: RateLimitRule, subject: string, windowStart: number): string {
  const digest = createHash("sha256")
    .update(`${rule.name}:${subject}`)
    .digest("base64url")
    .slice(0, 22);
  return `${rule.name}:${digest}:${windowStart}`;
}

/**
 * Counts one request against `rule` for `subject`, and says whether it is
 * over the line. Call once per attempt — it increments.
 */
export async function consume(
  rule: RateLimitRule,
  subject: string,
): Promise<RateLimitResult> {
  const windowMs = rule.windowSeconds * 1000;
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const resetAt = new Date(windowStart + windowMs);

  try {
    await connectDb();

    const doc = await RateLimit.findOneAndUpdate(
      { _id: bucketKey(rule, subject, windowStart) },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: resetAt } },
      { upsert: true, returnDocument: "after" },
    ).lean();

    const count = doc?.count ?? 1;
    return {
      limited: count > rule.limit,
      remaining: Math.max(0, rule.limit - count),
      degraded: false,
      resetAt,
    };
  } catch {
    return { limited: false, remaining: rule.limit, degraded: true, resetAt };
  }
}

/** Counts a request against the caller's IP address. */
export async function consumeByIp(rule: RateLimitRule): Promise<RateLimitResult> {
  return consume(rule, await clientIp());
}

/** The rules the application uses, named in one place so the allowances can
 *  be reviewed together rather than hunted for. */
export const RULES = {
  /** Public lead-capture forms: enquiries, offers, waitlist. */
  publicForm: { name: "public-form", limit: 5, windowSeconds: 60 },
  /** Password reset requests, per IP. Deliberately tighter. */
  passwordReset: { name: "password-reset", limit: 5, windowSeconds: 900 },
  /**
   * Sign-in attempts, per IP.
   *
   * Loose on purpose. Much of this audience reaches the site through a
   * mobile carrier's NAT, so one address can legitimately be a whole
   * town — a tight per-IP limit here locks out real buyers long before it
   * inconveniences anyone guessing passwords. `loginPerAccount` is the
   * rule that does the actual protecting.
   */
  login: { name: "login", limit: 10, windowSeconds: 300 },
  /**
   * Sign-in attempts against ONE address, from anywhere.
   *
   * The limit that matters: a password list spread across a botnet never
   * trips a per-IP counter, and this is the only thing standing between
   * that and an unlimited number of guesses. Tighter than the per-IP rule
   * because a genuine person signing into their own account does not need
   * ten attempts in five minutes.
   */
  loginPerAccount: { name: "login-account", limit: 6, windowSeconds: 900 },
  /**
   * New accounts, per IP. Shares the carrier-NAT caveat above, so it is
   * sized to stop a script rather than a street.
   */
  signUp: { name: "sign-up", limit: 10, windowSeconds: 900 },
  /** Placing an order. Generous, since a genuine buyer may retry. */
  checkout: { name: "checkout", limit: 10, windowSeconds: 600 },
  /**
   * Taking an original off the market for fifteen minutes.
   *
   * Sized to the hold window rather than to comfort: an address that has
   * reserved fifteen one-of-a-kind paintings in a quarter of an hour is
   * not shopping. A real buyer reaches checkout with a handful of pieces
   * and may retry once or twice.
   */
  reserve: { name: "reserve", limit: 15, windowSeconds: 900 },
  /** Guest order lookups — the one place an order number can be guessed at. */
  orderLookup: { name: "order-lookup", limit: 8, windowSeconds: 600 },
} as const satisfies Record<string, RateLimitRule>;
