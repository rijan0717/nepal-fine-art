import { defineRouting } from "next-intl/routing";

export const locales = ["en", "ne"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Human-readable names, each written in its own language. A language
 *  switcher that says "Nepali" to a Nepali speaker is the wrong way round. */
export const localeNames: Record<Locale, string> = {
  en: "English",
  ne: "नेपाली",
};

/** BCP 47 tags for the `lang` attribute, hreflang and Open Graph. */
export const localeTags: Record<Locale, string> = {
  en: "en",
  ne: "ne-NP",
};

export const routing = defineRouting({
  locales,
  defaultLocale,

  // Every locale carries its prefix, including the default. Proposal section 7
  // requires each language to be a complete, separately indexed version of the
  // site; a bare, unprefixed English route would give English two addresses
  // and hand Google a duplicate to resolve.
  localePrefix: "always",

  // First visit uses the browser's Accept-Language as a hint; the choice is
  // then remembered in a cookie (proposal section 7).
  localeDetection: true,

  // Localised pathnames. The Nepali side uses romanised Latin slugs rather
  // than Devanagari: a Devanagari URL percent-encodes into an unreadable
  // string when pasted into WhatsApp or Viber, which are the dominant sharing
  // channels for this audience. Devanagari stays in titles, headings, body
  // copy and metadata, where it does the ranking work. See proposal section 7.
  pathnames: {
    "/": "/",
    "/artworks": { en: "/artworks", ne: "/kalakriti" },
    "/artworks/[slug]": { en: "/artworks/[slug]", ne: "/kalakriti/[slug]" },
    "/themes": { en: "/themes", ne: "/vishaya" },
    "/artist": { en: "/artist", ne: "/kalakar" },
    "/collections": { en: "/collections", ne: "/sangraha" },
    "/places": { en: "/places", ne: "/sthan" },
    "/map": { en: "/map", ne: "/nakshaa" },
    "/journal": { en: "/journal", ne: "/patrika" },
    "/commissions": { en: "/commissions", ne: "/adesh" },
    "/press": { en: "/press", ne: "/press" },
    "/about": { en: "/about", ne: "/hamro-barema" },
    "/faq": { en: "/faq", ne: "/prashnottar" },
    "/contact": { en: "/contact", ne: "/sampark" },
    "/cart": { en: "/cart", ne: "/cart" },
    "/track": { en: "/track", ne: "/track" },

    // Accounts
    "/login": { en: "/login", ne: "/pravesh" },
    "/register": { en: "/register", ne: "/darta" },
    "/account": { en: "/account", ne: "/khata" },
    "/forgot-password": { en: "/forgot-password", ne: "/password-birsiyo" },
    "/reset-password": { en: "/reset-password", ne: "/naya-password" },

    // Internal. The admin area is monolingual English and noindex, so its
    // path is identical in both locales rather than romanised.
    "/admin": "/admin",
    "/admin/artworks": "/admin/artworks",
    "/admin/orders": "/admin/orders",
    "/admin/enquiries": "/admin/enquiries",
    "/admin/orders/[id]": "/admin/orders/[id]",
    "/admin/artworks/new": "/admin/artworks/new",
    "/admin/artworks/[id]": "/admin/artworks/[id]",

    "/type-test": "/type-test",
  },
});
