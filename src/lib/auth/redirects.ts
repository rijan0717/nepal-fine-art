import type { Locale } from "@/i18n/routing";
import { localePath, type Href } from "@/lib/seo/urls";

/**
 * Where a sign-in may send someone afterwards.
 *
 * An allowlist of internal pages rather than a path taken from the query
 * string. "Return to where you were" is the classic open-redirect: accept
 * `?next=` as a URL and the sign-in page becomes a way to bounce a visitor
 * to someone else's site wearing this gallery's address, which is exactly
 * what a phishing link wants. Validating it with a "starts with /" check is
 * the usual half-fix, and `//evil.example` starts with a slash.
 *
 * So the query carries a KEY, not a path, and anything unrecognised is
 * ignored and the visitor goes to the home page. The key is also locale
 * independent, which a literal path could not be: the Nepali account page is
 * `/ne/khata`, and a path captured in one language would be wrong in the
 * other.
 */
const DESTINATIONS = {
  account: "/account",
  orders: "/account/orders",
  addresses: "/account/addresses",
  wishlist: "/account/wishlist",
  cart: "/cart",
  checkout: "/checkout",
} as const satisfies Record<string, Href>;

export type NextKey = keyof typeof DESTINATIONS;

export function isNextKey(value: unknown): value is NextKey {
  return typeof value === "string" && value in DESTINATIONS;
}

/** The locale-correct path for a key, or the home page for anything else. */
export function resolveNext(value: unknown, locale: Locale): string {
  if (!isNextKey(value)) return localePath(locale, "/");
  return localePath(locale, DESTINATIONS[value]);
}

/** The sign-in page, carrying where to come back to. */
export function signInPath(locale: Locale, next: NextKey): string {
  return `${localePath(locale, "/login")}?next=${next}`;
}
