import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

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
