import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

export default createMiddleware(routing);

export const config = {
  /**
   * Run on every path except Next internals, the API namespace, and anything
   * carrying a file extension (images, fonts, sitemap.xml, robots.txt).
   *
   * The double backslash is load-bearing. In a JavaScript string `"\."`
   * collapses to `"."`, which in a regex means *any character* — so
   * `.*\..*` written with one backslash becomes `.*..*`, matches every path
   * of length one or more, and the negative lookahead then excludes the
   * entire site. The middleware silently stops running on all but `/`, and
   * localised pathnames such as /ne/kalakriti 404 because nothing rewrites
   * them to /ne/artworks.
   */
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
