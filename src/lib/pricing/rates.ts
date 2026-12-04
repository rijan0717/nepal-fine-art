/**
 * Rates: the parts that are pure arithmetic.
 *
 * Deliberately NOT `server-only`, and deliberately separate from fx.ts.
 * That file fetches, which needs a network and a server; this one parses
 * and rounds, which needs neither — so it can be tested directly, which is
 * where the bug actually was. The payload from Nepal Rastra Bank comes back
 * as an object for a single date and an array for a range, and assuming the
 * array meant no price was shown at all.
 */

export type UsdRate = {
  /** Rupees per one US dollar. */
  nprPerUsd: number;
  /** The date NRB published it, as an ISO date. Null for a fixed rate. */
  publishedOn: string | null;
  source: "nrb" | "fixed";
};

/**
 * Sanity bounds.
 *
 * The rate has sat between about 100 and 160 rupees to the dollar for a
 * decade. Anything outside this is a parse that went wrong or an endpoint
 * that changed shape, and showing it would put a painting on the site at
 * ten dollars. Refusing is the safe failure.
 */
export const MIN_RATE = 50;
export const MAX_RATE = 400;

/* eslint-disable @typescript-eslint/no-explicit-any */

export function parseNrb(body: unknown): UsdRate | null {
  const payload = (body as any)?.data?.payload;
  const day = Array.isArray(payload) ? payload[0] : payload;
  if (!day || !Array.isArray(day.rates)) return null;

  const usd = day.rates.find(
    (row: any) => row?.currency?.iso3?.toUpperCase() === "USD",
  );
  if (!usd) return null;

  const sell = Number(usd.sell);
  // `unit` is how many of the foreign currency the quote is for — 1 for the
  // dollar, 100 for the yen. Dividing by it is what makes this a per-unit
  // rate whatever the currency.
  const unit = Number(usd.currency?.unit ?? 1);

  if (!Number.isFinite(sell) || !Number.isFinite(unit) || unit <= 0) return null;

  const nprPerUsd = sell / unit;
  if (nprPerUsd < MIN_RATE || nprPerUsd > MAX_RATE) return null;

  return {
    nprPerUsd,
    publishedOn: typeof day.date === "string" ? day.date : null,
    source: "nrb",
  };
}

/**
 * Rupees as dollars, rounded for reading rather than for accounting.
 *
 * Under a thousand dollars, to the nearest ten; above it, to the nearest
 * hundred. "US$1,372.48" claims a precision the rate does not have and
 * invites somebody to hold the gallery to it.
 */
export function approximateUsd(npr: number, rate: UsdRate): number {
  const raw = npr / rate.nprPerUsd;
  return raw < 1000 ? Math.round(raw / 10) * 10 : Math.round(raw / 100) * 100;
}

export function formatUsd(amount: number): string {
  return `US$${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
