import type { Locale } from "@/i18n/routing";
import { approximateUsd, formatUsd, getUsdRate } from "@/lib/pricing/fx";

/**
 * "≈ US$1,300" beside a rupee price.
 *
 * A server component with its own cached rate fetch, so a page that shows
 * twenty prices makes one request between them all — `getUsdRate` is a
 * cached function and twenty calls to it inside one render resolve to one.
 *
 * Renders NOTHING when the rate is unavailable, when the price is null
 * ("price on request"), or when the price is zero. Silence is the right
 * failure: the rupee price is the price, and a conversion is a courtesy
 * that can be withdrawn without the page making less sense.
 *
 * The `title` carries the rate and its date, so anyone who wants to know
 * where the number came from can find out without the page saying it twice.
 */
export async function ApproxUsd({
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

  const rate = await getUsdRate();
  if (!rate) return null;

  const usd = formatUsd(approximateUsd(npr, rate));
  const ne = locale === "ne";

  const source =
    rate.source === "nrb"
      ? `Nepal Rastra Bank${rate.publishedOn ? `, ${rate.publishedOn}` : ""}`
      : "fixed rate";

  return (
    <span
      className={`text-ink-faint ${className}`}
      // Latin digits and a dollar sign, in both languages.
      lang="en"
      title={`1 USD = ${rate.nprPerUsd.toFixed(2)} NPR (${source})`}
    >
      {ne ? "लगभग " : "approx. "}
      {usd}
    </span>
  );
}
