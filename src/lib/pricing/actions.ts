"use server";

import { cookies } from "next/headers";
import { CURRENCY_COOKIE, isDisplayCurrency } from "./currency-cookie";

/**
 * Change the currency prices are shown in.
 *
 * A server action rather than `document.cookie`, so the cookie is
 * `httpOnly`-adjacent in spirit and, more usefully, set before the
 * refresh that follows it — writing it in the browser and refreshing in
 * the same tick is a race the refresh sometimes wins, and the page
 * comes back in the old currency.
 *
 * A year, because this is a reading preference and asking again next
 * week is just noise. `lax` because it must survive arriving from a
 * search result.
 */
export async function setCurrencyAction(code: string): Promise<void> {
  if (!isDisplayCurrency(code)) return;

  const store = await cookies();
  store.set(CURRENCY_COOKIE, code, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    // Readable by the client is fine and occasionally useful; there is
    // nothing in here worth protecting.
    httpOnly: false,
  });
}
