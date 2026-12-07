import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isProduction = process.env.NODE_ENV === "production";

/**
 * Content Security Policy.
 *
 * `'unsafe-inline'` on script-src is required by Next's own inline bootstrap
 * and by the JSON-LD blocks the artwork pages emit. Removing it means moving
 * to a per-request nonce, which in turn makes every page dynamic — and the
 * SEO strategy depends on those pages being prerendered. The trade is
 * deliberate; it should be revisited if the app ever renders user-supplied
 * HTML, which today it does not.
 *
 * `'unsafe-eval'` is development only — React Refresh needs it, production
 * does not get it.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // Artwork images will come from the CDN once the media pipeline exists;
  // until then data: covers the placeholder tones.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Google sign-in posts the token exchange server-side, so the browser only
  // ever talks to this origin.
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ");

/**
 * Response headers applied to every route.
 *
 * These are the controls a penetration test looks for first and the ones
 * most often missing: clickjacking, MIME sniffing, referrer leakage and
 * transport downgrade.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Belt and braces with frame-ancestors above, for older browsers.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Sends the origin cross-site and the full path same-site, so analytics
  // still work without leaking which artwork someone was looking at.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  ...(isProduction
    ? [
        {
          // Two years, subdomains included. Only in production: sending this
          // from localhost would pin http://localhost to HTTPS in the
          // developer's browser and break every other local project.
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  /**
   * Fewer candidate widths per image.
   *
   * `next/image` writes a `srcset` listing every configured width, and
   * the defaults are eight device widths plus eight thumbnail widths —
   * generous for a site that might show a full-bleed 4K photograph.
   * This one does not: the widest image container is the artwork
   * viewer at roughly 55vw, and a gallery page is a grid of cards at
   * 30vw. The 2048 and 3840 entries were never fetched and only ever
   * written, 52 times over on the home page, in the HTML and again in
   * the RSC payload beside it.
   *
   * These are the widths the layout actually asks for, rounded up to
   * leave headroom for a 2× display. Removing a width does not degrade
   * anything — the browser picks the next one up — but ADDING pages
   * that need a genuinely larger image means revisiting this list.
   */
  images: {
    deviceSizes: [640, 828, 1080, 1440, 1920],
    imageSizes: [32, 64, 96, 160, 256, 384],

    /**
     * AVIF first, WebP second.
     *
     * The default is WebP only. AVIF is typically 20–30% smaller again
     * at the same quality, which matters most on exactly the connection
     * this gallery's buyers are on — a phone in Nepal — and the whole
     * page is photographs.
     *
     * The cost is encode time on a cache miss: AVIF is slower to encode
     * than WebP, so the first request for a given size pays for it.
     * Every later request is served from the image cache, and the
     * browser falls back to WebP where AVIF is unsupported, so there is
     * no device this makes worse.
     */
    formats: ["image/avif", "image/webp"],
  },

  // Error detail belongs in the server log, not in a response header that
  // tells an attacker exactly which framework version to look up.
  poweredByHeader: false,

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  // Tailwind v4 is wired through Turbopack here rather than through a
  // postcss.config file — there is no postcss config in this project, so
  // removing this rule silently disables Tailwind entirely. The build still
  // succeeds; it just emits no utilities, which is far harder to notice than
  // an error.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
