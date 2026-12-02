import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Crawl policy (proposal section 8.1).
 *
 * The admin area, auth pages and the internal type specimen are excluded.
 * Filtered gallery URLs are blocked by query string rather than left to
 * canonical tags alone: without this, every theme-plus-sort-plus-page
 * combination becomes a near-duplicate page and dilutes the whole site.
 * The clean collection and the curated theme links in the sitemap remain
 * crawlable.
 *
 * AI crawlers are NOT blocked here, deliberately. Proposal section 8.4 treats
 * answer-engine visibility as something the gallery wants. That is a business
 * decision rather than a technical default, and it should be confirmed with
 * the artist before launch, since the images are the business's core asset.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/*/admin",
          "/*/admin/",
          "/*/login",
          "/*/register",
          "/*/pravesh",
          "/*/darta",
          "/*/account",
          "/*/khata",
          "/*/type-test",
          "/*/cart",
          "/*?sort=",
          "/*?page=",
          "/*?availability=",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
