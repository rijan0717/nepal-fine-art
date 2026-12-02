import type { MetadataRoute } from "next";
import { listAllSlugs, listThemes } from "@/lib/artworks/queries";
import { locales } from "@/i18n/routing";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Sitemap covering both locales (proposal section 8.1).
 *
 * Every entry carries `alternates.languages`, which is how Google learns that
 * /en/artworks/x and /ne/kalakriti/x are the same work in two languages
 * rather than two pages competing for the same queries.
 *
 * Filtered gallery URLs are deliberately absent. Only the clean collection
 * and the curated theme pages belong here; the facet policy keeps every other
 * combination out of the index.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [artworks, themes] = await Promise.all([listAllSlugs(), listThemes()]);

  const path = (locale: string, segment: "artworks" | "themes" | "artist") => {
    if (locale === "en") return segment;
    return segment === "artworks"
      ? "kalakriti"
      : segment === "themes"
        ? "vishaya"
        : "kalakar";
  };

  const entries: MetadataRoute.Sitemap = [];

  // Home
  entries.push({
    url: `${SITE_URL}/en`,
    changeFrequency: "weekly",
    priority: 1,
    alternates: {
      languages: Object.fromEntries(
        locales.map((l) => [l, `${SITE_URL}/${l}`]),
      ),
    },
  });

  for (const locale of locales) {
    entries.push(
      {
        url: `${SITE_URL}/${locale}/${path(locale, "artworks")}`,
        changeFrequency: "daily",
        priority: 0.9,
      },
      {
        url: `${SITE_URL}/${locale}/${path(locale, "themes")}`,
        changeFrequency: "monthly",
        priority: 0.7,
      },
      {
        url: `${SITE_URL}/${locale}/${path(locale, "artist")}`,
        changeFrequency: "monthly",
        priority: 0.8,
      },
    );
  }

  for (const artwork of artworks) {
    entries.push({
      url: `${SITE_URL}/en/artworks/${artwork.slugEn}`,
      lastModified: artwork.updatedAt,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: {
        languages: {
          en: `${SITE_URL}/en/artworks/${artwork.slugEn}`,
          ne: `${SITE_URL}/ne/kalakriti/${artwork.slugNe}`,
        },
      },
    });
  }

  for (const theme of themes) {
    entries.push({
      url: `${SITE_URL}/en/artworks?theme=${theme.slugEn}`,
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: {
          en: `${SITE_URL}/en/artworks?theme=${theme.slugEn}`,
          ne: `${SITE_URL}/ne/kalakriti?theme=${theme.slugNe}`,
        },
      },
    });
  }

  return entries;
}
