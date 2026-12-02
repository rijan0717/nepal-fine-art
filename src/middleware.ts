import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Run on every path except Next internals, the API namespace and anything
  // with a file extension (images, fonts, sitemap, robots).
  matcher: ["/((?!api|_next|_vercel|.*\..*).*)"],
};
