import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { currentLocale } from "@/i18n/server";
import { Stagger, StaggerItem } from "@/components/animations";
import { BrandMark } from "./brand-mark";
import { SocialLinks } from "./social-links";
import { FooterAccordionColumn } from "./footer-accordion";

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
        // Order tracking belongs in email confirmations and /account/orders
        // rather than in the storefront footer.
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
      <div className="mx-auto w-full max-w-[100rem] px-6 lg:px-12 py-14">
        {/*
          The footer is the one block on the site that is ALWAYS below the
          fold, so `whileInView` is the natural trigger — it has arrived
          exactly when a reader reaches the bottom.

          It also sits outside `(site)/template.tsx`, in the layout, so it
          is not remounted on navigation: it animates once per full page
          load rather than replaying every time somebody clicks a link,
          which at the foot of every page would quickly become a tic.
        */}
        <Stagger className="grid gap-4 sm:gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <StaggerItem
            direction="up"
            className="flex flex-col items-center text-center pb-4 sm:items-start sm:text-left sm:pb-0"
          >
            {/* Larger here than in the header on purpose: the footer is
                the one place the emblem is looked AT rather than past,
                and at 64px the temple and the script under it were a
                smudge. */}
            <BrandMark size={112} className="mb-4" />
            <p className="font-display text-xl font-bold text-ink">{site("name")}</p>
            {/* Brand name — Latin in every locale. */}
            <p lang="en" className="text-xs font-bold uppercase tracking-wider text-ink-muted mt-1">
              {site("tagline")}
            </p>
          </StaggerItem>

          {columns.map((column) => (
            <StaggerItem key={column.heading} direction="up">
              <FooterAccordionColumn
                heading={column.heading}
                links={column.links}
              />
            </StaggerItem>
          ))}
        </Stagger>

        {/* The closing bar: centred stack on mobile, three aligned columns
            on sm+ screens. The outer three ends draw inwards — the social
            links from the left, the build credit from the right, the
            copyright straight up between them — so the rule reads as one
            bar settling rather than three separate arrivals. The delay
            lets the columns above land first. */}
        <Stagger
          delay={0.12}
          className="mt-10 sm:mt-12 pt-6 border-t border-line grid gap-6 sm:grid-cols-3 sm:items-center text-center sm:text-left"
        >
          <StaggerItem direction="left">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink mb-3">
              {footer("connect")}
            </h2>
            <SocialLinks locale={locale} className="justify-center sm:justify-start" />
          </StaggerItem>

          <StaggerItem direction="up">
            <p className="text-xs font-bold text-ink text-center">
              © {year} <span lang="en">Nepal Fine Art Gallery</span>
            </p>
          </StaggerItem>

          <StaggerItem
            direction="right"
            className="text-xs font-bold text-ink text-center sm:text-right"
          >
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
                    className="text-ink hover:text-deep underline underline-offset-2 transition-colors"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
          </StaggerItem>
        </Stagger>
      </div>
    </footer>
  );
}
