import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

/**
 * One place that knows what a URL on this site looks like.
 *
 * Since `localePrefix` is `as-needed`, English lives at `/artworks` and
 * Nepali at `/ne/kalakriti`. Hand-writing `/${locale}/artworks` therefore
 * produces a path that redirects at best and 404s at worst, so every
 * canonical, hreflang, sitemap entry and server-side redirect is built here
 * through next-intl's own resolver instead.
 */

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export type Href = Parameters<typeof getPathname>[0]["href"];

/** Locale-correct path, e.g. `/artworks` (en) or `/ne/kalakriti` (ne). */
export function localePath(locale: Locale, href: Href): string {
  return getPathname({ href, locale });
}

/** The same, absolute. Used wherever a full origin is required: sitemap,
 *  Open Graph, structured data and emails. */
export function absoluteUrl(locale: Locale, href: Href): string {
  return `${SITE_URL}${localePath(locale, href)}`;
}
