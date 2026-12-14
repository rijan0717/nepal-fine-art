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
import { FlyToCart } from "@/components/cart/fly-to-cart";
import {
  FlyToWishlist,
  WishlistIndicator,
} from "@/components/wishlist/wishlist-indicator";
import { AccountMenu, AccountMenuFallback } from "./account-menu";
import { HeaderShell } from "./header-shell";
import { MegaMenu, type MegaColumn, type MegaLink } from "./mega-menu";
import {
  MobileNavAccordion,
  type MobileNavEntry,
} from "./mobile-nav-accordion";
import { BrandMark } from "./brand-mark";
import {
  CurrencySwitcherSlot,
  CurrencySwitcherFallback,
} from "@/components/pricing/currency-switcher-slot";

/** Fallback gallery preview tiles when the catalogue has no uploaded photos yet. */
const FALLBACK_PREVIEWS: NonNullable<MegaLink["preview"]> = [
  { url: "/previews/himalaya-dawn.webp", blurDataUrl: null, focalX: 0.5, focalY: 0.5 },
  { url: "/previews/phewa-lake.webp", blurDataUrl: null, focalX: 0.5, focalY: 0.5 },
  { url: "/previews/patan-heritage.webp", blurDataUrl: null, focalX: 0.5, focalY: 0.5 },
  { url: "/previews/boudhanath-dusk.webp", blurDataUrl: null, focalX: 0.5, focalY: 0.5 },
  { url: "/previews/village-hills.webp", blurDataUrl: null, focalX: 0.5, focalY: 0.5 },
  { url: "/previews/sketchbook-study.webp", blurDataUrl: null, focalX: 0.5, focalY: 0.5 },
];

function previewPair(
  pool: NonNullable<MegaLink["preview"]>,
  index: number,
): NonNullable<MegaLink["preview"]> {
  if (pool.length === 0) return [];
  const first = pool[index % pool.length];
  const second = pool[(index + 1) % pool.length];
  return first.url === second.url ? [first] : [first, second];
}

/** Top-level header navigation items. `columns` below gives Best Seller,
 *  Collections, Gallery, and Artist hover subcategory panels. */
const NAV = [
  { href: "/artworks", key: "bestSeller", menu: "bestSeller" },
  { href: "/themes", key: "collections", menu: "collections" },
  { href: "/artworks", key: "artworks", menu: "gallery" },
  { href: "/artist", key: "artistMenu", menu: "artist" },
  { href: "/contact", key: "contactUs", menu: null },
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

  const dbCovers = themes
    .map((theme) => theme.cover)
    .filter((cover): cover is NonNullable<typeof cover> => Boolean(cover));
  const previewPool = dbCovers.length > 0 ? dbCovers : FALLBACK_PREVIEWS;

  const themeLinks: MegaLink[] = themes.map((theme, i) => {
    const name = localise(theme, "name", locale);
    // Its own cover plus the next one along, falling back to studio preview
    // tiles when no photographs have been uploaded yet.
    const covers = [
      theme.cover ?? previewPool[i % previewPool.length],
      themes[(i + 1) % themes.length]?.cover ??
        previewPool[(i + 1) % previewPool.length],
    ].filter((cover): cover is NonNullable<typeof cover> => Boolean(cover));

    return {
      label: name.value,
      lang: name.lang,
      href: localePath(locale, {
        pathname: "/artworks",
        query: { theme: slugFor(theme, locale) },
      }),
      preview: covers.length > 0 ? covers : previewPair(previewPool, i),
    };
  });

  const defaultPreview = previewPair(previewPool, 0);

  const browse: MegaLink[] = [
    {
      label: t("artworks"),
      href: localePath(locale, "/artworks"),
      preview: previewPair(previewPool, 0),
    },
    {
      label: locale === "ne" ? "अहिले उपलब्ध" : "Available now",
      href: localePath(locale, {
        pathname: "/artworks",
        query: { availability: "available" },
      }),
      preview: previewPair(previewPool, 1),
    },
    {
      label: locale === "ne" ? "बिक्री भइसकेका" : "Sold archive",
      href: localePath(locale, {
        pathname: "/artworks",
        query: { availability: "sold" },
      }),
      preview: previewPair(previewPool, 2),
    },
    {
      label: t("themes"),
      href: localePath(locale, "/themes"),
      preview: previewPair(previewPool, 3),
    },
    {
      label: t("map"),
      href: localePath(locale, "/places"),
      preview: previewPair(previewPool, 4),
    },
    {
      label: locale === "ne" ? "अर्डरका कामहरू" : "Commissioned work",
      href: localePath(locale, "/commissions"),
      preview: previewPair(previewPool, 5),
    },
  ];

  const categoryLinks: MegaLink[] = categories.map((category, i) => {
    const name = localise(category, "name", locale);
    const categoryPreview = category.coverImageUrl
      ? [
          {
            url: category.coverImageUrl,
            blurDataUrl: null,
            focalX: 0.5,
            focalY: 0.5,
          },
          previewPool[(i + 2) % previewPool.length],
        ]
      : previewPair(previewPool, i + 2);
    return {
      label: name.value,
      lang: name.lang,
      href: localePath(locale, {
        pathname: "/artworks",
        query: { category: slugFor(category, locale) },
      }),
      preview: categoryPreview,
    };
  });

  // Capped: this is navigation, not the index — /places is one click away
  // in the first column.
  const placeLinks: MegaLink[] = places.slice(0, 6).map((place, i) => {
    const name = localise(place, "name", locale);
    const placePreview = place.coverImageUrl
      ? [
          {
            url: place.coverImageUrl,
            blurDataUrl: null,
            focalX: 0.5,
            focalY: 0.5,
          },
          previewPool[(i + 1) % previewPool.length],
        ]
      : previewPair(previewPool, i + 1);
    return {
      label: name.value,
      lang: name.lang,
      href: localePath(locale, {
        pathname: "/places/[slug]",
        params: { slug: slugFor(place, locale) },
      }),
      preview: placePreview,
    };
  });

  const bestSellerColumns: MegaColumn[] = [
    {
      heading: locale === "ne" ? "लोकप्रिय विकल्प" : "Curated",
      links: [
        {
          label: locale === "ne" ? "अहिले उपलब्ध" : "Available now",
          href: localePath(locale, {
            pathname: "/artworks",
            query: { availability: "available" },
          }),
          preview: previewPair(previewPool, 0),
        },
        {
          label: locale === "ne" ? "नयाँ संकलन" : "New arrivals",
          href: localePath(locale, {
            pathname: "/artworks",
            query: { sort: "newest" },
          }),
          preview: previewPair(previewPool, 1),
        },
        {
          label: locale === "ne" ? "बिक्री भइसकेका" : "Sold archive",
          href: localePath(locale, {
            pathname: "/artworks",
            query: { availability: "sold" },
          }),
          preview: previewPair(previewPool, 2),
        },
        {
          label: locale === "ne" ? "अर्डरका कामहरू" : "Commissioned work",
          href: localePath(locale, "/commissions"),
          preview: previewPair(previewPool, 3),
        },
      ],
    },
    ...(categoryLinks.length > 0
      ? [
          {
            heading: locale === "ne" ? "कलाकृति वर्ग" : "Product categories",
            links: categoryLinks,
          },
        ]
      : []),
  ];

  const collectionsColumns: MegaColumn[] = [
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

  const artistColumns: MegaColumn[] = [
    {
      heading: t("artistMenu"),
      links: [
        {
          label: t("artist"),
          href: localePath(locale, "/artist"),
          preview: previewPair(previewPool, 4),
        },
        {
          label: t("commissions"),
          href: localePath(locale, "/commissions"),
          preview: previewPair(previewPool, 2),
        },
        {
          label: t("about"),
          href: localePath(locale, "/about"),
          preview: previewPair(previewPool, 3),
        },
        {
          label: t("journal"),
          href: localePath(locale, "/blog"),
          preview: previewPair(previewPool, 5),
        },
        {
          label: t("press"),
          href: localePath(locale, "/press"),
          preview: previewPair(previewPool, 0),
        },
      ],
    },
  ];

  const menuByKey: Record<
    "bestSeller" | "collections" | "gallery" | "artist",
    {
      href: string;
      columns: MegaColumn[];
      defaultPreview: MegaLink["preview"];
    }
  > = {
    bestSeller: {
      href: localePath(locale, {
        pathname: "/artworks",
        query: { availability: "available" },
      }),
      columns: bestSellerColumns,
      defaultPreview: previewPair(previewPool, 0),
    },
    collections: {
      href: localePath(locale, "/themes"),
      columns: collectionsColumns,
      defaultPreview: previewPair(previewPool, 1),
    },
    gallery: {
      href: localePath(locale, "/artworks"),
      columns: galleryColumns,
      defaultPreview,
    },
    artist: {
      href: localePath(locale, "/artist"),
      columns: artistColumns,
      defaultPreview: previewPair(previewPool, 4),
    },
  };

  const wordmark = (
    <Link href="/" className="group flex items-center gap-3 shrink-0">
      {/* Decorative here: the gallery's name is the text beside it, and a
          screen reader announcing both would say it twice. */}
      <BrandMark size={44} priority />
      <span className="block">
        <span className="block font-display text-xl font-bold text-ink">{site("name")}</span>
      {/* The gallery name is a proper noun and stays in Latin script in
          every locale. It is marked lang="en" so the :lang(ne) rules do
          not apply Devanagari typography and looser leading to Latin
          text, and so screen readers do not announce it with Nepali
          pronunciation. */}
      <span
        lang="en"
        className="block text-xs font-bold tracking-wider uppercase text-ink-muted font-body"
      >
        {site("tagline")}
        </span>
      </span>
    </Link>
  );

  const mobileEntries: MobileNavEntry[] = NAV.map(({ href, key, menu }) => {
    const columns = menu ? menuByKey[menu].columns : [];
    const browseHeading = locale === "ne" ? "हेर्नुहोस्" : "Browse";
    const filteredGroups = columns
      .filter((col) => !(menu === "gallery" && col.heading === browseHeading))
      .map((col) => ({
        heading: col.heading,
        links: col.links.map((item) => ({
          label: item.label,
          href: item.href,
          lang: item.lang,
        })),
      }));

    return {
      key,
      label: t(key),
      href,
      groups: filteredGroups,
    };
  });

  return (
    <HeaderShell
      menu={
        <nav aria-label="Main, mobile" className="container-page py-4 space-y-5">
          <MobileNavAccordion entries={mobileEntries} />

          {/* Centered Wishlist + Cart + Account icons on mobile */}
          <div className="flex items-center justify-center gap-8 border-b border-line pb-4">
            <WishlistIndicator variant="mobile" showFlyOverlay={false} />
            <CartIndicator variant="mobile" showFlyOverlay={false} />
            <Suspense fallback={<AccountMenuFallback />}>
              <AccountMenu />
            </Suspense>
          </div>

          {/* Currency exchange + Language switcher remain accessible on mobile */}
          <div className="flex flex-wrap items-center justify-center gap-5 pb-10">
            <Suspense fallback={<CurrencySwitcherFallback />}>
              <CurrencySwitcherSlot locale={locale} />
            </Suspense>
            <Suspense fallback={<span className="h-5 w-20" aria-hidden="true" />}>
              <SiteLanguageSwitcher />
            </Suspense>
          </div>
        </nav>
      }
    >
      {/*
        THE FLIGHTS ARE MOUNTED HERE, not beside the icons they fly to.

        They used to live inside the row below, which is `hidden md:flex`
        — so on a phone the thumbnail was being animated inside a
        `display: none` ancestor and nothing was ever drawn. The add
        worked, the badge counted, and the one piece of feedback that
        says "it went up there" was missing precisely on the screens
        where the cart icon is out of sight to begin with.

        Mounted once, at a level that is never hidden, each finds its own
        destination at click time: the header icon on a desktop, the
        hamburger on a phone.
      */}
      <FlyToCart />
      <FlyToWishlist />

      <div className="mx-auto w-full max-w-[100rem] px-6 lg:px-12 py-4 flex items-center justify-between gap-8">
        {wordmark}

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-7 lg:gap-10">
            {NAV.map(({ href, key, menu }) => {
              const mega = menu ? menuByKey[menu] : null;
              return mega && mega.columns.length > 0 ? (
                <li key={key}>
                  <MegaMenu
                    label={t(key)}
                    href={mega.href}
                    columns={mega.columns}
                    defaultPreview={mega.defaultPreview}
                  />
                </li>
              ) : (
                <li key={key}>
                  <Link
                    href={href}
                    className="whitespace-nowrap text-sm font-bold text-ink hover:text-deep transition-colors"
                  >
                    {t(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Hidden on mobile: the hamburger in HeaderShell occupies this
            corner there, and two controls in one place is one too many. */}
        <div className="hidden md:flex items-center gap-5 lg:gap-6 shrink-0">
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

          {/* The flights are mounted once at header level, above — see the
              note there. Passing `false` here keeps a second, invisible
              copy from listening for the same event. */}
          <WishlistIndicator showFlyOverlay={false} />

          <CartIndicator showFlyOverlay={false} />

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
            className="rounded-lg bg-[#0a0a0a] text-white px-4 py-2 text-sm font-bold hover:bg-[#262626] transition-colors"
          >
            {t("enquire")}
          </Link>
        </div>
      </div>
    </HeaderShell>
  );
}
