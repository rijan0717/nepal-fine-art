import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { currentLocale } from "@/i18n/server";
import { localePath } from "@/lib/seo/urls";
import { listCategories, listThemesWithCovers } from "@/lib/artworks/queries";
import { listPlaces } from "@/lib/places/queries";
import { localise, slugFor } from "@/lib/content/localise";
import { SiteLanguageSwitcher } from "./language-switcher";
import { CartIndicator } from "@/components/cart/add-to-cart-button";
import { AccountMenu, AccountMenuFallback } from "./account-menu";
import { HeaderShell } from "./header-shell";
import { MegaMenu, type MegaColumn, type MegaLink } from "./mega-menu";
import { BrandMark } from "./brand-mark";
import {
  CurrencySwitcherSlot,
  CurrencySwitcherFallback,
} from "@/components/pricing/currency-switcher-slot";
import { HeaderSearch } from "./header-search";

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
 * translations all render on the server. Only the sticky behaviour, the
 * mobile panel and the gallery menu are client-side.
 *
 * The gallery item opens a panel built FROM THE CATALOGUE: themes,
 * categories and places are already editable records, so the navigation
 * follows what is actually in the gallery and there is nothing extra for
 * anyone to administer. Each theme carries the most recent photograph
 * published under it, which is what the preview shows while somebody reads
 * its name — a gallery's navigation is a list of words for things that are
 * pictures, and the picture is worth more than the word.
 *
 * The right-hand side is deliberately quiet. The account controls are one
 * menu and the only emphasised action on the page is the one that leads to
 * work.
 */
export async function SiteHeader() {
  const t = await getTranslations("nav");
  const site = await getTranslations("site");
  const locale = await currentLocale();

  const [themes, categories, places] = await Promise.all([
    listThemesWithCovers(),
    listCategories(),
    listPlaces(),
  ]);

  const themeLinks: MegaLink[] = themes.map((theme, i) => {
    const name = localise(theme, "name", locale);
    // Its own cover plus the next one along, so the preview fills both
    // tiles without a second query per theme.
    const covers = [theme.cover, themes[(i + 1) % themes.length]?.cover].filter(
      (cover): cover is NonNullable<typeof cover> => Boolean(cover),
    );

    return {
      label: name.value,
      lang: name.lang,
      href: localePath(locale, {
        pathname: "/artworks",
        query: { theme: slugFor(theme, locale) },
      }),
      preview: covers.length > 0 ? covers : undefined,
    };
  });

  const defaultPreview = themes
    .map((theme) => theme.cover)
    .filter((cover): cover is NonNullable<typeof cover> => Boolean(cover))
    .slice(0, 2);

  const browse: MegaLink[] = [
    { label: t("artworks"), href: localePath(locale, "/artworks") },
    {
      label: locale === "ne" ? "अहिले उपलब्ध" : "Available now",
      href: localePath(locale, {
        pathname: "/artworks",
        query: { availability: "available" },
      }),
    },
    {
      label: locale === "ne" ? "बिक्री भइसकेका" : "Sold archive",
      href: localePath(locale, {
        pathname: "/artworks",
        query: { availability: "sold" },
      }),
    },
    { label: t("themes"), href: localePath(locale, "/themes") },
    { label: t("map"), href: localePath(locale, "/places") },
    {
      label: locale === "ne" ? "अर्डरका कामहरू" : "Commissioned work",
      href: localePath(locale, "/commissions"),
    },
  ];

  const categoryLinks: MegaLink[] = categories.map((category) => {
    const name = localise(category, "name", locale);
    return {
      label: name.value,
      lang: name.lang,
      href: localePath(locale, {
        pathname: "/artworks",
        query: { category: slugFor(category, locale) },
      }),
    };
  });

  // Capped: this is navigation, not the index — /places is one click away
  // in the first column.
  const placeLinks: MegaLink[] = places.slice(0, 6).map((place) => {
    const name = localise(place, "name", locale);
    return {
      label: name.value,
      lang: name.lang,
      href: localePath(locale, {
        pathname: "/places/[slug]",
        params: { slug: slugFor(place, locale) },
      }),
    };
  });

  const galleryColumns: MegaColumn[] = [
    { heading: locale === "ne" ? "हेर्नुहोस्" : "Browse", links: browse },
    ...(themeLinks.length > 0
      ? [{ heading: t("themes"), links: themeLinks }]
      : []),
    ...(categoryLinks.length + placeLinks.length > 0
      ? [
          {
            heading: locale === "ne" ? "वर्ग र स्थान" : "Categories & places",
            links: [...categoryLinks, ...placeLinks],
          },
        ]
      : []),
  ];

  const wordmark = (
    <Link href="/" className="group flex items-center gap-3 shrink-0">
      {/* Decorative here: the gallery's name is the text beside it, and a
          screen reader announcing both would say it twice. */}
      <BrandMark size={44} priority />
      <span className="block">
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

            {/*
              The gallery panel's links, flat. A hover menu has nothing to
              offer a phone, so the same destinations are listed here
              rather than being unreachable on the device most of this
              audience uses.
            */}
            {galleryColumns.map((column) => (
              <li key={column.heading} className="pt-5">
                <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-1">
                  {column.heading}
                </h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        lang={link.lang}
                        className="block py-2 text-sm text-ink-muted border-b border-line"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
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
            {NAV.map(({ href, key }) =>
              // Only the gallery item opens a panel. A menu under every
              // word would make the header a wall that moves when you
              // cross it.
              href === "/artworks" && galleryColumns.length > 1 ? (
                <li key={href}>
                  <MegaMenu
                    label={t(key)}
                    href={localePath(locale, "/artworks")}
                    columns={galleryColumns}
                    defaultPreview={defaultPreview}
                  />
                </li>
              ) : (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-ink-muted hover:text-ink transition-colors"
                  >
                    {t(key)}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>

        {/* Hidden on mobile: the hamburger in HeaderShell occupies this
            corner there, and two controls in one place is one too many. */}
        <div className="hidden md:flex items-center gap-5">
          <HeaderSearch locale={locale} />

          {/*
            Beside the cart, because the two answer the same question:
            what will this cost me.

            Suspended because it reads the currency cookie. Outside a
            boundary that single read would make every page under this
            layout dynamic, and the gallery's SEO depends on them being
            static — the same reason the account menu is suspended.
          */}
          <Suspense fallback={<CurrencySwitcherFallback />}>
            <CurrencySwitcherSlot locale={locale} />
          </Suspense>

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
