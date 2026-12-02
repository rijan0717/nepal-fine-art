import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SiteLanguageSwitcher } from "./language-switcher";
import { CartIndicator } from "@/components/cart/add-to-cart-button";
import { AccountMenu, AccountMenuFallback } from "./account-menu";

/** Routes shown in the main navigation. Hrefs are the INTERNAL pathnames from
 *  routing.ts; the Link component resolves each to the localised path. */
const NAV = [
  { href: "/artworks", key: "artworks" },
  { href: "/themes", key: "themes" },
  { href: "/map", key: "map" },
  { href: "/artist", key: "artist" },
  { href: "/journal", key: "journal" },
  { href: "/contact", key: "contact" },
] as const;

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const site = await getTranslations("site");

  return (
    <header className="border-b border-line">
      <div className="mx-auto max-w-7xl px-4 py-5 flex items-center justify-between gap-6">
        <Link href="/" className="group">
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

        <div className="flex items-center gap-5">
          <CartIndicator />
          {/* Reads the session cookie. Suspended so the rest of the layout
              still prerenders — see the note in account-menu.tsx. */}
          <Suspense fallback={<AccountMenuFallback />}>
            <AccountMenu />
          </Suspense>
          <SiteLanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
