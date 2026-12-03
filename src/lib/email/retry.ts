/**
 * The retry schedule, kept separate from the outbox itself.
 *
 * `outbox.ts` is `server-only`, which makes it unimportable outside a Next
 * runtime — including from a test. The schedule is pure arithmetic and is
 * exactly the part worth testing, so it lives here where a test can reach
 * it. The outbox re-exports both, so callers see one module.
 */

/**
 * Minutes to wait after each failed attempt.
 *
 * The gaps widen so a provider having a bad hour is not hammered, and the
 * last one is long enough that the whole schedule spans most of a day —
 * an overnight outage must not quietly lose a buyer's confirmation. The
 * first gap is short, because a blip should not delay one by half an hour.
 */
export const RETRY_MINUTES = [1, 5, 30, 120, 720] as const;

/** How many times a failed message is retried. */
export const MAX_RETRIES = RETRY_MINUTES.length;

/**
 * How many times it is sent in total before being abandoned — the first
 * try plus the retries. Named carefully because the off-by-one is easy:
 * five gaps in the schedule means six attempts, not five.
 */
export const MAX_ATTEMPTS = MAX_RETRIES + 1;

/** When to try again after `attempts` failures, or null once they are spent
 *  and the message should be abandoned for a human to look at. */
export function nextAttemptAt(
  attempts: number,
  now: Date = new Date(),
): Date | null {
  const minutes = RETRY_MINUTES[attempts - 1];
  if (minutes === undefined) return null;
  return new Date(now.getTime() + minutes * 60_000);
}
