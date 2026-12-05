import type { Locale } from "@/i18n/routing";
import { approximate, formatMoney, getRates } from "@/lib/pricing/fx";
import { readCurrencyCookie } from "@/lib/pricing/currency-cookie";

/**
 * A price, in the one currency the visitor chose.
 *
 * It used to be "NPR 45,000  approx. US$300" — the real price, with a
 * conversion beside it. Now it is one figure in the selected currency,
 * which is what was asked for and what every other gallery site does.
 *
 * READ THIS BEFORE TRUSTING THE NUMBER. The gallery sells in Nepali
 * rupees. Every order, invoice and refund is NPR, and a figure shown
 * here in dollars or yen is a CONVERSION at today's central-bank rate,
 * not a price anyone is held to — the rate moves, and what is charged
 * is the rupee amount. That is why:
 *
 *   - the default is NPR, so the unchanged page shows the real price;
 *   - a converted figure is rounded to two significant figures, which
 *     signals an estimate in a way "$1,372.48" does not;
 *   - the `title` names the rate and the date it was published;
 *   - the CART AND CHECKOUT ARE NOT TOUCHED. They stay in rupees,
 *     because that is the amount being taken. A basket that totals in
 *     dollars and charges in rupees is the kind of thing that produces
 *     chargebacks.
 *
 * It reads a cookie, so every caller must keep it inside a Suspense
 * boundary or the page stops being prerendered.
 */
export async function Price({
  npr,
  locale,
  className = "",
}: {
  npr: number | null | undefined;
  locale: Locale;
  className?: string;
}) {
  if (npr === null || npr === undefined || !Number.isFinite(npr) || npr <= 0) {
    return null;
  }

  const currency = await readCurrencyCookie();

  // The rupee needs no table and no rate: it is the price as recorded.
  if (currency === "NPR") {
    return (
      <span className={className} lang="en">
        {formatMoney(npr, "NPR", locale)}
      </span>
    );
  }

  const table = await getRates();
  const perUnit = table?.npr[currency];

  // No rate for the chosen currency — the bank did not quote it today,
  // or could not be reached. Fall back to the real price rather than
  // showing nothing or guessing.
  if (!table || !perUnit) {
    return (
      <span className={className} lang="en">
        {formatMoney(npr, "NPR", locale)}
      </span>
    );
  }

  const source =
    table.source === "nrb"
      ? `Nepal Rastra Bank${table.publishedOn ? `, ${table.publishedOn}` : ""}`
      : "fixed rate";

  return (
    <span
      className={className}
      lang="en"
      title={`${formatMoney(npr, "NPR", locale)} · 1 ${currency} = ${perUnit.toFixed(2)} NPR (${source})`}
    >
      {formatMoney(approximate(npr / perUnit), currency, locale)}
    </span>
  );
}

/** The space a price takes while it streams in, so the card does not
 *  jump when it arrives. */
export function PriceFallback({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-[1em] w-24 align-middle bg-paper-deep ${className}`}
    />
  );
}
