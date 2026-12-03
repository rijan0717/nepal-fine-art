import "server-only";
import { getLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { defaultLocale, locales, type Locale } from "./routing";

/**
 * The request's locale, narrowed.
 *
 * `getLocale` is typed as a plain string because next-intl does not know this
 * project's locale union. Everything that builds a URL needs the union, so
 * the narrowing happens once here rather than at each call site.
 */
export async function currentLocale(): Promise<Locale> {
  const locale = await getLocale();
  return hasLocale(locales, locale) ? locale : defaultLocale;
}
