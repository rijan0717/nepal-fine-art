import type { MetadataRoute } from "next";
import {
  listAllSlugs,
  listCategories,
  listThemes,
} from "@/lib/artworks/queries";
import { listPublishedSlugs } from "@/lib/cms/queries";
import { listPlaces } from "@/lib/places/queries";
import { listCommissionSlugs } from "@/lib/commissions/queries";
import { POLICIES } from "@/lib/legal/policies";
import { locales, type Locale } from "@/i18n/routing";
import { absoluteUrl, type Href } from "@/lib/seo/urls";

/**
 * Sitemap covering both locales (proposal section 8.1).
 *
 * Every entry carries `alternates.languages`, which is how Google learns that
 * /artworks/x and /ne/kalakriti/x are the same work in two languages rather
 * than two pages competing for the same queries.
 *
 * Paths come from `absoluteUrl`, never from string concatenation: English is
 * unprefixed and the Nepali segments are romanised, so the two sides of a
 * pair share no spelling at all.
 *
 * Filtered gallery URLs are deliberately absent. Only the clean collection
 * and the curated theme pages belong here; the facet policy keeps every other
 * combination out of the index.
 */

/** One sitemap row plus the reciprocal hreflang block for the same page. */
function bilingual(
  href: Href,
  rest: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">,
): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl("en", href),
    ...rest,
    alternates: {
      languages: Object.fromEntries(
        locales.map((l) => [l, absoluteUrl(l, href)]),
      ),
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [artworks, themes, categories, places, commissions, cms] =
    await Promise.all([
    listAllSlugs(),
    listThemes(),
    listCategories(),
    listPlaces(),
    listCommissionSlugs(),
    // The CMS is the other datastore. If it is unreachable the sitemap
    // should still list the catalogue rather than failing entirely —
    // robots.txt points here and an error page is worse than a short file.
    listPublishedSlugs().catch(() => ({ posts: [], pages: [] })),
  ]);

  const entries: MetadataRoute.Sitemap = [
    bilingual("/", { changeFrequency: "weekly", priority: 1 }),
    bilingual("/artworks", { changeFrequency: "daily", priority: 0.9 }),
    bilingual("/themes", { changeFrequency: "monthly", priority: 0.7 }),
    bilingual("/artist", { changeFrequency: "monthly", priority: 0.8 }),
    bilingual("/about", { changeFrequency: "yearly", priority: 0.5 }),
    bilingual("/faq", { changeFrequency: "monthly", priority: 0.5 }),
    bilingual("/contact", { changeFrequency: "yearly", priority: 0.5 }),
    bilingual("/commissions", { changeFrequency: "monthly", priority: 0.6 }),
    bilingual("/press", { changeFrequency: "yearly", priority: 0.4 }),
    bilingual("/glossary", { changeFrequency: "monthly", priority: 0.6 }),
    bilingual("/places", { changeFrequency: "monthly", priority: 0.6 }),
    bilingual("/map", { changeFrequency: "monthly", priority: 0.5 }),
    bilingual("/blog", { changeFrequency: "weekly", priority: 0.6 }),
    bilingual("/policies", { changeFrequency: "yearly", priority: 0.3 }),
  ];

  // Policies. One slug in both languages, so the pair is built from the
  // same string — see lib/legal/policies.ts.
  for (const policy of POLICIES) {
    entries.push(
      bilingual(
        { pathname: "/policies/[slug]", params: { slug: policy.slug } },
        { lastModified: new Date(policy.updated), changeFrequency: "yearly", priority: 0.3 },
      ),
    );
  }

  // Places. Slugs differ per locale, like artworks and themes.
  for (const place of places) {
    const slugs: Record<Locale, string> = {
      en: place.slugEn,
      ne: place.slugNe,
    };
    entries.push({
      url: absoluteUrl("en", {
        pathname: "/places/[slug]",
        params: { slug: slugs.en },
      }),
      changeFrequency: "monthly",
      priority: 0.5,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [
            l,
            absoluteUrl(l, {
              pathname: "/places/[slug]",
              params: { slug: slugs[l] },
            }),
          ]),
        ),
      },
    });
  }

  // Commissioned work. Indexable: these pages answer "has this artist done
  // this before", which is the query that precedes every commission
  // enquiry. They carry no price and no Offer — nothing here is for sale.
  for (const work of commissions) {
    const slugs: Record<Locale, string> = {
      en: work.slugEn,
      ne: work.slugNe,
    };
    entries.push({
      url: absoluteUrl("en", {
        pathname: "/commissions/[slug]",
        params: { slug: slugs.en },
      }),
      lastModified: work.updatedAt,
      changeFrequency: "monthly",
      priority: 0.6,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [
            l,
            absoluteUrl(l, {
              pathname: "/commissions/[slug]",
              params: { slug: slugs[l] },
            }),
          ]),
        ),
      },
    });
  }

  // Blog posts and standalone CMS pages. The CMS is monolingual, so one
  // slug serves both locales and the pair is reciprocal on the same string.
  for (const post of cms.posts) {
    entries.push(
      bilingual(
        { pathname: "/blog/[slug]", params: { slug: post.slug } },
        { lastModified: post.updatedAt, changeFrequency: "monthly", priority: 0.5 },
      ),
    );
  }

  for (const page of cms.pages) {
    entries.push(
      bilingual(
        { pathname: "/[slug]", params: { slug: page.slug } },
        { lastModified: page.updatedAt, changeFrequency: "monthly", priority: 0.4 },
      ),
    );
  }

  // Artwork pages. The slug itself differs per locale, so each side is
  // resolved against that locale's own slug rather than shared.
  for (const artwork of artworks) {
    const slugs: Record<Locale, string> = {
      en: artwork.slugEn,
      ne: artwork.slugNe,
    };
    entries.push({
      url: absoluteUrl("en", {
        pathname: "/artworks/[slug]",
        params: { slug: slugs.en },
      }),
      lastModified: artwork.updatedAt,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [
            l,
            absoluteUrl(l, {
              pathname: "/artworks/[slug]",
              params: { slug: slugs[l] },
            }),
          ]),
        ),
      },
    });
  }

  // Curated theme filters. These are the only faceted URLs that are indexable
  // — robots.txt keeps sort, page and availability combinations out.
  for (const theme of themes) {
    const slugs: Record<Locale, string> = { en: theme.slugEn, ne: theme.slugNe };
    entries.push({
      url: absoluteUrl("en", {
        pathname: "/artworks",
        query: { theme: slugs.en },
      }),
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [
            l,
            absoluteUrl(l, { pathname: "/artworks", query: { theme: slugs[l] } }),
          ]),
        ),
      },
    });
  }

  // Categories are a clean facet — "all the antiques" is a page worth
  // ranking — so unlike sort and page they belong in the index.
  for (const category of categories) {
    const slugs: Record<Locale, string> = {
      en: category.slugEn,
      ne: category.slugNe,
    };
    entries.push({
      url: absoluteUrl("en", {
        pathname: "/artworks",
        query: { category: slugs.en },
      }),
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [
            l,
            absoluteUrl(l, {
              pathname: "/artworks",
              query: { category: slugs[l] },
            }),
          ]),
        ),
      },
    });
  }

  return entries;
}
