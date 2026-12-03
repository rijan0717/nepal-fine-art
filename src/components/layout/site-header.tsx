import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SiteLanguageSwitcher } from "./language-switcher";
import { CartIndicator } from "@/components/cart/add-to-cart-button";
import { AccountMenu, AccountMenuFallback } from "./account-menu";
import { HeaderShell } from "./header-shell";

/** Routes shown in the main navigation. Hrefs are the INTERNAL pathnames from
 *  routing.ts; the Link component resolves each to the localised path. */
const NAV = [
  { href: "/artworks", key: "artworks" },
  { href: "/themes", key: "themes" },
  { href: "/artist", key: "artist" },
  { href: "/blog", key: "journal" },
  { href: "/about", key: "about" },
] as const;

/**
 * The site header.
 *
 * Still a Server Component — the navigation, the account state and the
 * translations all render on the server. Only the sticky behaviour and
 * the mobile panel are client-side, in `HeaderShell`.
 *
 * The right-hand side is deliberately quiet. Previously it carried Cart,
 * Sign in, a filled "Create account" button and the language switcher,
 * four competing calls to action in the corner of a gallery that wants
 * people looking at paintings. The account controls are now one menu and
 * the only emphasised action on the page is the one that leads to work.
 */
export async function SiteHeader() {
  const t = await getTranslations("nav");
  const site = await getTranslations("site");

  const wordmark = (
    <Link href="/" className="group shrink-0">
      <span className="block text-xl text-ink">{site("name")}</span>
      {/* The gallery name is a proper noun and stays in Latin script in
          every locale. It is marked lang="en" so the :lang(ne) rules do
          not apply Devanagari typography and looser leading to Latin
          text, and so screen readers do not announce it with Nepali
          pronunciation. */}
      <span
        lang="en"
        className="block text-xs tracking-wider uppercase text-ink-faint font-body"
      >
        {site("tagline")}
      </span>
    </Link>
  );

  return (
    <HeaderShell
      menu={
        <nav aria-label="Main, mobile" className="container-page py-4">
          <ul className="flex flex-col">
            {NAV.map(({ href, key }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="block py-3 text-base text-ink border-b border-line"
                >
                  {t(key)}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/contact"
                className="block py-3 text-base text-ink border-b border-line"
              >
                {t("contact")}
              </Link>
            </li>
          </ul>

          <div className="flex items-center justify-between gap-4 pt-4">
            <Suspense fallback={<span className="h-5 w-24" aria-hidden="true" />}>
              <SiteLanguageSwitcher />
            </Suspense>
            <Link
              href="/artworks"
              className="bg-ink text-paper px-5 py-2.5 text-sm"
            >
              {t("artworks")}
            </Link>
          </div>
        </nav>
      }
    >
      <div className="container-page py-4 flex items-center justify-between gap-6">
        {wordmark}

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-7">
            {NAV.map(({ href, key }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="text-sm text-ink-muted hover:text-ink transition-colors"
                >
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Hidden on mobile: the hamburger in HeaderShell occupies this
            corner there, and two controls in one place is one too many. */}
        <div className="hidden md:flex items-center gap-5">
          <CartIndicator />

          {/* Reads the session cookie. Suspended so the rest of the layout
              still prerenders — see the note in account-menu.tsx. */}
          <Suspense fallback={<AccountMenuFallback />}>
            <AccountMenu />
          </Suspense>

          {/*
            The switcher reads usePathname, which is only known at request
            time. Outside a boundary it blocks the whole page from being
            prerendered — and the gallery's SEO depends on those pages
            being static. The fallback reserves the same space so the
            header does not jump when it streams in.
          */}
          <Suspense fallback={<span className="h-5 w-20" aria-hidden="true" />}>
            <SiteLanguageSwitcher />
          </Suspense>

          {/* The one emphasised action in the header. */}
          <Link
            href="/contact"
            className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors"
          >
            {t("enquire")}
          </Link>
        </div>
      </div>
    </HeaderShell>
  );
}
