import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BrandMark } from "./brand-mark";

/**
 * The copyright year, cached.
 *
 * `new Date()` read directly during a render is an unstable value: it changes
 * between renders, so Next refuses to prerender the page containing it. The
 * year is not worth making every page dynamic for, so it is cached and
 * refreshed daily instead.
 */
async function currentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

/**
 * Site footer.
 *
 * Also does real SEO work: it is the only place every secondary page is
 * linked from every other page, which is how the crawler reaches the press
 * kit, the FAQ and the commissions page without relying on the sitemap alone
 * (proposal section 8.1, internal linking).
 */
export async function SiteFooter() {
  const nav = await getTranslations("nav");
  const site = await getTranslations("site");
  const account = await getTranslations("account");
  const year = await currentYear();

  const columns = [
    {
      heading: nav("artworks"),
      links: [
        { href: "/artworks", label: nav("artworks") },
        { href: "/themes", label: nav("themes") },
        { href: "/commissions", label: nav("commissions") },
        { href: "/places", label: nav("map") },
      ] as const,
    },
    {
      heading: nav("artist"),
      links: [
        { href: "/artist", label: nav("artist") },
        { href: "/about", label: nav("about") },
        { href: "/press", label: nav("press") },
        { href: "/blog", label: nav("journal") },
        { href: "/glossary", label: nav("glossary") },
      ] as const,
    },
    {
      heading: nav("contact"),
      links: [
        { href: "/contact", label: nav("contact") },
        { href: "/faq", label: nav("faq") },
        // Order tracking belongs in the footer rather than behind an
        // account: most buyers here check out as guests, and the footer is
        // the one place they can reliably find it again.
        { href: "/track", label: nav("track") },
        // Someone verifying a certificate often has the card and no idea
        // where to start. The footer is on every page.
        { href: "/verify", label: nav("verify") },
        { href: "/account", label: account("navProfile") },
        // Required to be reachable from every page: a policy nobody can
        // find is not a published policy.
        { href: "/policies", label: nav("policies") },
      ] as const,
    },
  ];

  return (
    <footer className="border-t border-line mt-24">
      <div className="container-page py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandMark size={64} className="mb-3" />
            <p className="text-lg text-ink">{site("name")}</p>
            {/* Brand name — Latin in every locale. */}
            <p lang="en" className="text-xs uppercase tracking-wider text-ink-faint mt-1">
              {site("tagline")}
            </p>
          </div>

          {columns.map((column) => (
            <nav key={column.heading} aria-label={column.heading}>
              <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-3">
                {column.heading}
              </h2>
              <ul className="space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-muted hover:text-ink transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <p className="mt-12 pt-6 border-t border-line text-xs text-ink-faint">
          © {year} <span lang="en">Nepal Fine Art Gallery</span>
        </p>
      </div>
    </footer>
  );
}
