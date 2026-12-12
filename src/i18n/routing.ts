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

/**
 * Two-letter codes, for where the full names do not fit.
 *
 * The header switcher used "English / नेपाली", which is 13 characters and
 * two scripts in a corner that already holds a cart, an account menu and
 * a call to action. The full names are still what gets announced and what
 * appears anywhere there is room — see `localeNames`.
 */
export const localeShortNames: Record<Locale, string> = {
  en: "EN",
  ne: "ने",
};

/** BCP 47 tags for the `lang` attribute, hreflang and Open Graph. */
export const localeTags: Record<Locale, string> = {
  en: "en",
  ne: "ne-NP",
};

export const routing = defineRouting({
  locales,
  defaultLocale,

  // English is served unprefixed at `/`; Nepali carries `/ne`. next-intl
  // redirects `/en/…` to the bare path, so English still has exactly one
  // address and there is no duplicate for Google to resolve. The shorter
  // default is also what people actually type and share.
  localePrefix: "as-needed",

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
    "/places": { en: "/places", ne: "/sthan" },
    "/places/[slug]": { en: "/places/[slug]", ne: "/sthan/[slug]" },
    "/map": { en: "/map", ne: "/nakshaa" },
    "/glossary": { en: "/glossary", ne: "/shabdakosh" },
    // The CMS blog — the journal. "/journal" and "/collections" used to be
    // declared here for pages that were never built; a declared pathname
    // with no route typechecks as a valid Link and then 404s, which is the
    // failure this file exists to prevent, so they were removed. The nav
    // label is still "journal" and it points here.
    "/blog": { en: "/blog", ne: "/blog" },
    "/blog/[slug]": { en: "/blog/[slug]", ne: "/blog/[slug]" },
    "/commissions": { en: "/commissions", ne: "/adesh" },
    "/commissions/[slug]": { en: "/commissions/[slug]", ne: "/adesh/[slug]" },
    "/press": { en: "/press", ne: "/press" },
    "/about": { en: "/about", ne: "/hamro-barema" },
    "/faq": { en: "/faq", ne: "/prashnottar" },
    "/contact": { en: "/contact", ne: "/sampark" },
    "/cart": { en: "/cart", ne: "/cart" },
    "/wishlist": { en: "/wishlist", ne: "/ichchha-suchi" },
    "/checkout": { en: "/checkout", ne: "/bhuktani" },
    "/order/[orderNo]": { en: "/order/[orderNo]", ne: "/order/[orderNo]" },
    "/track": { en: "/track", ne: "/track" },
    // Certificate verification. The code is read off a printed card, so
    // the path stays identical in both languages — someone typing it from
    // a card should not have to know which site they are on.
    "/verify": { en: "/verify", ne: "/verify" },
    "/verify/[code]": { en: "/verify/[code]", ne: "/verify/[code]" },

    // Legal and policy pages. An index and a page each, so a single policy
    // can be linked to from a checkout, an email or a dispute.
    "/policies": { en: "/policies", ne: "/nitiharu" },
    "/policies/[slug]": { en: "/policies/[slug]", ne: "/nitiharu/[slug]" },

    // Accounts
    "/login": { en: "/login", ne: "/pravesh" },
    "/register": { en: "/register", ne: "/darta" },
    "/account": { en: "/account", ne: "/khata" },
    "/account/orders": { en: "/account/orders", ne: "/khata/order" },
    "/account/addresses": { en: "/account/addresses", ne: "/khata/thegana" },
    "/account/wishlist": { en: "/account/wishlist", ne: "/khata/ichchha-suchi" },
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
    "/admin/posts": "/admin/posts",
    "/admin/posts/new": "/admin/posts/new",
    "/admin/posts/[id]": "/admin/posts/[id]",
    "/admin/pages": "/admin/pages",
    "/admin/pages/new": "/admin/pages/new",
    "/admin/pages/[id]": "/admin/pages/[id]",
    "/admin/certificates": "/admin/certificates",
    "/admin/commissions": "/admin/commissions",
    "/admin/commissions/new": "/admin/commissions/new",
    "/admin/commissions/[id]": "/admin/commissions/[id]",
    "/admin/settings": "/admin/settings",
    "/admin/users": "/admin/users",
    "/admin/users/[id]": "/admin/users/[id]",
    "/admin/translations": "/admin/translations",
    "/admin/translations/[id]": "/admin/translations/[id]",
    "/admin/suggestions": "/admin/suggestions",

    // The admin's preview of an artwork, rendered in the STOREFRONT chrome
    // so an editor checks their work against the page a buyer gets. It is
    // staff-only and noindex, so like the admin it keeps one path in both
    // languages — but it sits in the site route group, which is what gives
    // it the real header and footer.
    "/preview/artworks/[id]": "/preview/artworks/[id]",

    "/type-test": "/type-test",

    // CMS pages, at the root. Declared LAST: next-intl matches in order
    // and this would otherwise swallow every path above it.
    "/[slug]": { en: "/[slug]", ne: "/[slug]" },
  },
});
