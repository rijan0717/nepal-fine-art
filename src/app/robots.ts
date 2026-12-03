import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/urls";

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
        // English is unprefixed and Nepali sits under /ne, so each private
        // area is listed at both addresses. A bare "/login" rule would not
        // cover "/ne/pravesh", and a "/*/login" rule no longer covers the
        // English one at all.
        disallow: [
          "/api/",
          "/admin",
          "/ne/admin",
          "/login",
          "/register",
          "/account",
          "/forgot-password",
          "/reset-password",
          "/ne/pravesh",
          "/ne/darta",
          "/ne/khata",
          "/ne/password-birsiyo",
          "/ne/naya-password",
          "/type-test",
          "/ne/type-test",
          "/cart",
          "/ne/cart",
          "/checkout",
          "/ne/bhuktani",
          "/order/",
          "/ne/order/",
          "/track",
          "/ne/track",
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
