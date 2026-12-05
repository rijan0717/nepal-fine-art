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

/**
 * The currencies offered in the switcher.
 *
 * Every one of them is in the SAME NRB payload the dollar comes from, so
 * offering eight costs exactly what offering one cost: a single request a
 * few times a day. Ordered as the switcher lists them — the dollar first
 * because it is the fallback, then the currencies the gallery's overseas
 * buyers actually hold.
 */
export const DISPLAY_CURRENCIES = [
  // The currency the gallery actually sells in, and the default. It is
  // in the list because a Nepali visitor should be able to get back to
  // it, and first because it is the only one that is a price rather
  // than a conversion of one.
  "NPR",
  "USD",
  "GBP",
  "EUR",
  "AUD",
  "CAD",
  "JPY",
  "CNY",
  "INR",
  "CHF",
  "SGD",
  "HKD",
  "KRW",
  "MYR",
  "THB",
  "SEK",
  "DKK",
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "BHD",
  "OMR",
] as const;

export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

/**
 * Plausibility bands, in rupees per ONE unit.
 *
 * The same guard as MIN_RATE/MAX_RATE above and for the same reason, but
 * a band that catches a bad dollar rate would wave a bad yen rate
 * straight through: the yen is worth about 0.9 rupees and the pound about
 * 180, so a single pair of numbers cannot police both. Each band is wide
 * enough to absorb years of drift and narrow enough that a misparsed unit
 * — the commonest failure, since NRB quotes the yen per 10 and the rupee
 * per 100 — falls outside it.
 */
const BANDS: Partial<Record<DisplayCurrency, readonly [number, number]>> = {
  NPR: [1, 1],
  USD: [MIN_RATE, MAX_RATE],
  GBP: [60, 500],
  EUR: [50, 450],
  AUD: [30, 300],
  CAD: [30, 300],
  JPY: [0.3, 5],
  CNY: [5, 60],
  INR: [0.8, 5],
  CHF: [50, 450],
  SGD: [30, 300],
  HKD: [5, 60],
  KRW: [0.02, 1],
  MYR: [10, 100],
  THB: [1, 20],
  SEK: [3, 50],
  DKK: [5, 60],
  AED: [10, 100],
  SAR: [10, 100],
  QAR: [10, 100],
  KWD: [150, 1500],
  BHD: [100, 1200],
  OMR: [100, 1200],
};

/**
 * The band for a currency nobody wrote one for.
 *
 * Wide, because it is guarding against a changed payload rather than
 * against drift: anything from a hundredth of a rupee to two thousand
 * rupees a unit is a real exchange rate somewhere, and anything outside
 * that is a parse that went wrong.
 */
const DEFAULT_BAND: readonly [number, number] = [0.01, 2000];

export type RateTable = {
  /** Rupees per ONE unit, keyed by ISO code. Missing = not shown. */
  npr: Partial<Record<DisplayCurrency, number>>;
  /** The date NRB published it, as an ISO date. Null for a fixed rate. */
  publishedOn: string | null;
  source: "nrb" | "fixed";
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Every offered currency in one pass over the payload.
 *
 * A currency that is absent, unparseable or outside its band is simply
 * left out of the table rather than failing the whole read — one odd row
 * from the central bank should cost that one currency, not the other
 * seven. Null only when there is no usable day in the payload at all.
 */
export function parseNrbRates(body: unknown): RateTable | null {
  const payload = (body as any)?.data?.payload;
  const day = Array.isArray(payload) ? payload[0] : payload;
  if (!day || !Array.isArray(day.rates)) return null;

  // The rupee is not quoted against itself, and it is never missing:
  // it is the price, not a conversion, so it is in the table before the
  // payload is read and stays there if the payload is useless.
  const npr: Partial<Record<DisplayCurrency, number>> = { NPR: 1 };

  for (const code of DISPLAY_CURRENCIES) {
    if (code === "NPR") continue;
    const row = day.rates.find(
      (entry: any) => entry?.currency?.iso3?.toUpperCase() === code,
    );
    if (!row) continue;

    const sell = Number(row.sell);
    // `unit` is how many of the foreign currency the quote is for — 1 for
    // the dollar, 10 for the yen, 100 for the Indian rupee. Dividing by it
    // is what makes this a per-unit rate whatever the currency.
    const unit = Number(row.currency?.unit ?? 1);
    if (!Number.isFinite(sell) || !Number.isFinite(unit) || unit <= 0) continue;

    const perUnit = sell / unit;
    const [low, high] = BANDS[code] ?? DEFAULT_BAND;
    if (perUnit < low || perUnit > high) continue;

    npr[code] = perUnit;
  }

  // One key means the rupee alone survived, which is the same as having
  // read nothing: there is no conversion to offer.
  if (Object.keys(npr).length <= 1) return null;

  return {
    npr,
    publishedOn: typeof day.date === "string" ? day.date : null,
    source: "nrb",
  };
}

/**
 * Rupees converted and rounded for reading, in any currency.
 *
 * The dollar rule — tens below a thousand, hundreds above — does not
 * survive a change of currency: ¥1,850,000 rounded to the nearest hundred
 * is still claiming precision nobody has. The rule here is TWO
 * significant figures, which is what the dollar rule already was at the
 * magnitudes it covered, and which reads the same way at every other.
 */
export function approximate(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const step = Math.max(10 ** (Math.floor(Math.log10(amount)) - 1), 1);
  return Math.round(amount / step) * step;
}

/**
 * The amount with its symbol, in the reader's locale.
 *
 * `Intl` rather than a symbol table: it knows that the yen takes no
 * decimals and that a Nepali locale groups digits differently, and
 * neither is worth hard-coding wrongly. No decimals anywhere, because the
 * figure was rounded to three significant figures a moment ago and
 * showing ".00" would undo the point of that.
 */
export function formatMoney(
  amount: number,
  currency: DisplayCurrency,
  locale: string,
): string {
  return new Intl.NumberFormat(locale === "ne" ? "ne-NP" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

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
