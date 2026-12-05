import "server-only";
import { cookies } from "next/headers";
import { DISPLAY_CURRENCIES, type DisplayCurrency } from "./rates";

/**
 * Which currency this visitor reads prices in, as a cookie.
 *
 * WHY A COOKIE AND NOT localStorage. The price is rendered on the
 * server now, not converted in the browser, so the server has to know
 * the choice before it renders — and the only thing the browser sends
 * with a request is a cookie. The switcher writes it and reloads.
 *
 * WHAT IT COSTS. Reading a cookie makes a render dynamic. Everything
 * that reads this one is therefore inside a Suspense boundary, so the
 * page around it still prerenders and only the price streams in. Read
 * it anywhere else and the gallery's static pages stop being static.
 *
 * NOT A SECURITY VALUE. It decides a display format. It is validated
 * against the known list all the same, because it arrives from the
 * client and is interpolated into a currency formatter.
 */

export const CURRENCY_COOKIE = "nfa_currency";

/** The one the gallery actually prices in. */
export const DEFAULT_CURRENCY: DisplayCurrency = "NPR";

export async function readCurrencyCookie(): Promise<DisplayCurrency> {
  const store = await cookies();
  const raw = store.get(CURRENCY_COOKIE)?.value;
  return isDisplayCurrency(raw) ? raw : DEFAULT_CURRENCY;
}

export function isDisplayCurrency(
  value: string | undefined,
): value is DisplayCurrency {
  return (
    value !== undefined &&
    (DISPLAY_CURRENCIES as readonly string[]).includes(value)
  );
}
