/**
 * Slugs for CMS content.
 *
 * Pure, so it can be tested and so the admin form can preview the slug as
 * the title is typed without a round trip.
 */

/** Paths the CMS must never claim, because the application already owns
 *  them. A page at /cart would shadow the real cart and be very confusing
 *  to debug. */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "artworks",
  "kalakriti",
  "artist",
  "kalakar",
  "themes",
  "vishaya",
  "collections",
  "sangraha",
  "places",
  "sthan",
  "map",
  "nakshaa",
  "journal",
  "patrika",
  "blog",
  "commissions",
  "adesh",
  "press",
  "about",
  "hamro-barema",
  "faq",
  "prashnottar",
  "contact",
  "sampark",
  "cart",
  "checkout",
  "bhuktani",
  "order",
  "track",
  "verify",
  "login",
  "pravesh",
  "register",
  "darta",
  "account",
  "khata",
  "forgot-password",
  "password-birsiyo",
  "reset-password",
  "naya-password",
  "type-test",
  "media",
  "uploads",
  "sitemap.xml",
  "robots.txt",
  "en",
  "ne",
]);

/**
 * Turns a title into a URL segment.
 *
 * Devanagari is transliterated no further than stripping it: a Nepali
 * title produces an empty slug and the editor is asked for one, which is
 * the same decision the artwork slugs made — a percent-encoded Devanagari
 * URL is unreadable when pasted into Viber or WhatsApp, which is how this
 * audience shares links.
 */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    // Strip diacritics left behind by the decomposition.
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

/** Tags arrive comma separated from the form. Trimmed, de-duplicated,
 *  case-folded, and empty entries dropped — "Nepal, nepal, ,Art" is two
 *  tags, not four. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of input.split(",")) {
    const tag = raw.trim().replace(/\s+/g, " ");
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }

  return out.slice(0, 25);
}

export function formatTags(tags: string[]): string {
  return tags.join(", ");
}
