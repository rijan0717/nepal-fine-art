import "server-only";
import { cacheLife } from "next/cache";
import {
  MAX_RATE,
  MIN_RATE,
  parseNrb,
  parseNrbRates,
  type RateTable,
  type UsdRate,
} from "./rates";

/**
 * The NPR → USD rate, for the approximate price shown beside the real one.
 *
 * WHAT IS AND IS NOT TRUE HERE. The gallery sells in Nepali rupees. Every
 * price, every total and every refund is NPR, and the USD figure is a
 * courtesy for a visitor who does not think in rupees — never a price, never
 * what gets charged. The pages that show it say "approximately" and the
 * amount carries the date the rate was published.
 *
 * SOURCE. Nepal Rastra Bank publishes the official daily rate at
 * nrb.org.np/api/forex — no key, no account, and it is the rate a Nepali
 * bank will actually quote, which a crowd-sourced aggregator is not. The
 * response carries `data.payload` — an object for a single date, an array
 * for a range — each day holding `rates[]` whose rows have
 * `currency.iso3`, `currency.unit`, `buy` and `sell`. Both shapes are
 * handled in rates.ts, which is where that is tested.
 *
 * We use SELL: that is what the bank charges to give you rupees, so it is
 * the rate a foreign buyer converting money to pay this invoice would meet.
 * Quoting the buy rate would flatter the price by half a percent and be
 * wrong in the buyer's favour exactly once — when they come to pay.
 *
 * FAILURE IS SILENT AND TOTAL. If the rate cannot be fetched, no USD figure
 * is shown anywhere. A stale or guessed conversion on a 200,000 rupee
 * painting is worse than no conversion, so there is no fallback to a
 * hard-coded number unless the gallery sets one deliberately.
 */

const NRB_ENDPOINT = "https://www.nrb.org.np/api/forex/v1/rate";

export async function getUsdRate(): Promise<UsdRate | null> {
  "use cache";
  // Published once a day. Hours is frequent enough to pick up today's rate
  // without asking a central bank for it on every page view.
  cacheLife("hours");

  // An explicit override, for a deployment that would rather fix the rate
  // than depend on a third party. Set FX_NPR_PER_USD and nothing is fetched.
  const fixed = Number(process.env.FX_NPR_PER_USD);
  if (Number.isFinite(fixed) && fixed >= MIN_RATE && fixed <= MAX_RATE) {
    return { nprPerUsd: fixed, publishedOn: null, source: "fixed" };
  }

  try {
    const today = new Date().toISOString().slice(0, 10);
    const url = `${NRB_ENDPOINT}?page=1&per_page=1&from=${today}&to=${today}`;

    const response = await fetch(url, {
      // A slow central bank must not hold up a page render. The rate is a
      // nicety; the painting is the page.
      signal: AbortSignal.timeout(4000),
      headers: { accept: "application/json" },
    });

    if (!response.ok) return null;

    const body: unknown = await response.json();
    return parseNrb(body);
  } catch {
    // Offline, timed out, rate-limited, or the shape changed. No USD shown.
    return null;
  }
}

/**
 * The whole table: every currency the switcher offers.
 *
 * One request, cached exactly as `getUsdRate` is — NRB returns all of
 * them in the same payload, so showing eight currencies costs no more
 * network than showing one. The dollar override (`FX_NPR_PER_USD`) still
 * applies and yields a one-currency table, which is the honest result:
 * a deployment that pins the dollar has said nothing about the yen.
 */
export async function getRates(): Promise<RateTable | null> {
  "use cache";
  cacheLife("hours");

  const fixed = Number(process.env.FX_NPR_PER_USD);
  if (Number.isFinite(fixed) && fixed >= MIN_RATE && fixed <= MAX_RATE) {
    return { npr: { USD: fixed }, publishedOn: null, source: "fixed" };
  }

  try {
    const today = new Date().toISOString().slice(0, 10);
    const url = `${NRB_ENDPOINT}?page=1&per_page=1&from=${today}&to=${today}`;

    const response = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { accept: "application/json" },
    });

    if (!response.ok) return null;

    const body: unknown = await response.json();
    return parseNrbRates(body);
  } catch {
    return null;
  }
}

// Re-exported so call sites import the rate and the formatting from one
// place, while the pure half stays testable on its own.
export {
  approximate,
  approximateUsd,
  formatMoney,
  formatUsd,
  parseNrb,
  parseNrbRates,
  DISPLAY_CURRENCIES,
} from "./rates";
export type { UsdRate, RateTable, DisplayCurrency } from "./rates";
