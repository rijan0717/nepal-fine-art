import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { currentLocale } from "@/i18n/server";
import { BrandMark } from "./brand-mark";
import { SocialLinks } from "./social-links";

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
  const footer = await getTranslations("footer");
  const year = await currentYear();
  // The header already reads the locale on every page, so the footer
  // asking for it too costs nothing extra in rendering terms.
  const locale = await currentLocale();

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
            {/* Larger here than in the header on purpose: the footer is
                the one place the emblem is looked AT rather than past,
                and at 64px the temple and the script under it were a
                smudge. */}
            <BrandMark size={112} className="mb-4" />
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

        {/* The closing bar, in three: where to find the gallery on the
            left, the copyright in the middle, the build credit on the
            right. A three-column grid rather than `justify-between`,
            because with three items of different widths that centres
            nothing — the middle one just lands wherever the other two
            leave room. Stacks on a narrow screen. */}
        <div className="mt-12 pt-6 border-t border-line grid gap-6 sm:grid-cols-3 sm:items-center">
          <div>
            {/* Headed, because an unlabelled row of glyphs asks the
                visitor to recognise three logos before they know what
                the row is for. */}
            <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-3">
              {footer("connect")}
            </h2>
            <SocialLinks locale={locale} />
          </div>

          <p className="text-xs text-ink-faint sm:text-center">
            © {year} <span lang="en">Nepal Fine Art Gallery</span>
          </p>

          <div className="text-xs text-ink-faint sm:text-right">
            {/* The build credit. `t.rich` rather than three concatenated
                strings: the name sits in the middle of the sentence in
                English and at the front of it in Nepali, and splitting a
                sentence around a link is how translations end up
                ungrammatical. */}
            <p>
              {footer.rich("poweredBy", {
                portfolio: (chunks) => (
                  <a
                    href="https://rijan-pariyar.com.np/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink-muted hover:text-ink underline underline-offset-2 transition-colors"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
