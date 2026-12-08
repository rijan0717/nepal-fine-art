/**
 * Working out a discount, in exactly one place.
 *
 * The percentage is DERIVED, never stored. Keeping it in the database
 * alongside the two prices makes it a third fact that can contradict the
 * other two: drop the asking price and a stored "20% off" goes on
 * claiming a saving that is no longer true until somebody remembers to
 * edit it. A gallery selling provenance cannot afford a price badge that
 * lies, even by accident.
 *
 * No `server-only` here on purpose: the admin form shows the editor the
 * same figure the shop will show a buyer, as they type it, which means
 * this has to run in the browser too. It is pure arithmetic over numbers
 * that are already public.
 */

export type Discount = {
  /** Whole percent off, rounded. Always 1–99. */
  percent: number;
  /** The old price, for the struck-through figure. */
  wasNpr: number;
  /** The current price. */
  nowNpr: number;
  /** What the buyer keeps, in rupees. */
  savingNpr: number;
};

/**
 * A discount, or null when there plainly is not one.
 *
 * Returns null rather than a zero so that call sites read as
 * `if (discount)` and cannot accidentally render "0% off".
 *
 * Refuses, deliberately:
 *   - a missing price on either side (price on request is not a sale);
 *   - a "was" at or below the asking price, which is not a discount;
 *   - anything that rounds to 0%, because "0% off" is noise;
 *   - 100% or more, which would mean a free or negative price and is far
 *     more likely to be a typo in the admin than a real giveaway.
 */
export function discountFor(
  priceNpr: number | null | undefined,
  compareAtNpr: number | null | undefined,
): Discount | null {
  if (
    priceNpr === null ||
    priceNpr === undefined ||
    compareAtNpr === null ||
    compareAtNpr === undefined
  ) {
    return null;
  }

  const now = Number(priceNpr);
  const was = Number(compareAtNpr);

  if (!Number.isFinite(now) || !Number.isFinite(was)) return null;
  if (now < 0 || was <= 0) return null;
  if (was <= now) return null;

  const percent = Math.round(((was - now) / was) * 100);
  if (percent < 1 || percent > 99) return null;

  return { percent, wasNpr: was, nowNpr: now, savingNpr: was - now };
}
