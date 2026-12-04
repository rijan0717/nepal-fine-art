import type { Locale } from "@/i18n/routing";

/**
 * Picks the right language off a record that carries paired `<field>En` and
 * `<field>Ne` columns.
 *
 * English is the documented fallback (proposal section 7): when a Nepali
 * value is missing the English text is shown rather than an empty space. The
 * returned `isFallback` flag matters — a page showing fallback text must not
 * claim, via `lang` or hreflang, to be Nepali content, or we hand Google a
 * false language signal and the page competes with its own English twin.
 */
export type Localised = {
  value: string;
  /** True when Nepali was requested but is missing and English was used. */
  isFallback: boolean;
  /** BCP 47 tag of the text ACTUALLY returned, for the `lang` attribute. */
  lang: "en" | "ne-NP";
};

type PairedKeys<K extends string> = {
  [P in `${K}En`]: string | null;
} & {
  [P in `${K}Ne`]?: string | null;
};

export function localise<K extends string>(
  record: PairedKeys<K>,
  field: K,
  locale: Locale,
): Localised {
  const en = (record as Record<string, string | null>)[`${field}En`] ?? "";
  const ne = (record as Record<string, string | null>)[`${field}Ne`] ?? "";

  if (locale === "ne" && ne.trim()) {
    return { value: ne, isFallback: false, lang: "ne-NP" };
  }
  if (locale === "ne") {
    return { value: en, isFallback: true, lang: "en" };
  }
  return { value: en, isFallback: false, lang: "en" };
}

/** Convenience when only the string is needed. */
export function text<K extends string>(
  record: PairedKeys<K>,
  field: K,
  locale: Locale,
): string {
  return localise(record, field, locale).value;
}

/** The slug for a locale, used to build canonical URLs. */
export function slugFor(
  record: { slugEn: string; slugNe: string },
  locale: Locale,
): string {
  return locale === "ne" ? record.slugNe : record.slugEn;
}

/**
 * Formats a price for display.
 *
 * Prefixed NPR, not Rs: the gallery sells to buyers outside Nepal as well,
 * and "Rs" is also the Indian and Sri Lankan rupee. The USD approximation
 * shown beside it comes from lib/pricing/fx.ts and is never this figure.
 *
 * A null price is meaningful: it means "price on request", where the piece
 * captures an enquiry instead of offering a direct purchase
 * (proposal section 5.6). Callers must handle that case explicitly rather
 * than rendering "NPR 0".
 */
export function formatNpr(
  value: { toString(): string } | null | undefined,
  locale: Locale,
): string | null {
  if (value === null || value === undefined) return null;
  const n = Number(value.toString());
  if (!Number.isFinite(n)) return null;
  // en-IN gives the lakh/crore grouping Nepali and Indian readers expect.
  return `NPR ${n.toLocaleString(locale === "ne" ? "ne-NP" : "en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

export function formatDimensions(
  widthCm: number | null,
  heightCm: number | null,
): string | null {
  if (!widthCm && !heightCm) return null;
  if (widthCm && heightCm) return `${widthCm} × ${heightCm} cm`;
  return `${widthCm ?? heightCm} cm`;
}
