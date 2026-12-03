import type { MetadataRoute } from "next";
import {
  listAllSlugs,
  listCategories,
  listThemes,
} from "@/lib/artworks/queries";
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
  const [artworks, themes, categories] = await Promise.all([
    listAllSlugs(),
    listThemes(),
    listCategories(),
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
  ];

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
