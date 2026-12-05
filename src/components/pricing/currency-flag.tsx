"use client";

import type { DisplayCurrency } from "@/lib/pricing/rates";

/**
 * The flag beside a currency code.
 *
 * THE MAPPING IS THE FIRST TWO LETTERS. ISO 4217 currency codes are
 * built from the ISO 3166 country code plus a letter for the currency —
 * USD is US + D, JPY is JP + Y, BHD is BH + D. That holds for every
 * currency Nepal Rastra Bank quotes, with one exception: the euro, which
 * belongs to no single country and takes the European flag.
 *
 * WHY AN <img> AND NOT next/image. These are 20px decorations served
 * already-optimised; putting twenty-two of them through the image
 * pipeline would generate twenty-two variants of files that are a
 * kilobyte each. They are `aria-hidden` and sit beside the code they
 * illustrate, so a flag that fails to load costs the control nothing —
 * the code is the label, the flag is the ornament.
 */

const EXCEPTIONS: Partial<Record<DisplayCurrency, string>> = {
  // No country; the Council of Europe's flag is the conventional stand-in.
  EUR: "eu",
};

export function CurrencyFlag({
  currency,
  className = "",
}: {
  currency: DisplayCurrency;
  className?: string;
}) {
  const country = EXCEPTIONS[currency] ?? currency.slice(0, 2).toLowerCase();

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${country}.png`}
      alt=""
      aria-hidden="true"
      width={20}
      height={15}
      loading="lazy"
      decoding="async"
      className={`h-[15px] w-5 shrink-0 object-cover ${className}`}
    />
  );
}
