import type { Locale } from "@/i18n/routing";
import { getRates, type DisplayCurrency } from "@/lib/pricing/fx";
import { readCurrencyCookie } from "@/lib/pricing/currency-cookie";
import { CurrencySwitcher } from "./currency-switcher";

/**
 * The switcher, with the rates and the current choice read on the
 * server.
 *
 * Its own file so the header can wrap exactly this in Suspense: it
 * reads a cookie, and a cookie read outside a boundary opts every page
 * under the layout out of prerendering. Inside one, the header renders
 * static and the switcher streams in.
 */
export async function CurrencySwitcherSlot({ locale }: { locale: Locale }) {
  const [table, current] = await Promise.all([
    getRates(),
    readCurrencyCookie(),
  ]);

  // No rates means no conversions to offer, so no control. The rupee
  // alone is not a choice.
  if (!table) return null;

  return (
    <CurrencySwitcher
      locale={locale}
      current={current}
      available={Object.keys(table.npr) as DisplayCurrency[]}
    />
  );
}

/** Reserves the control's width so the header does not jump when it
 *  streams in. */
export function CurrencySwitcherFallback() {
  return <span className="h-8 w-[5.5rem]" aria-hidden="true" />;
}
