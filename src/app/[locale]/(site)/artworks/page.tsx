import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import {
  listCategories,
  listThemes,
  type GalleryFilters,
} from "@/lib/artworks/queries";
import { localise, slugFor } from "@/lib/content/localise";
import {
  ArtworkGrid,
  ArtworkGridSkeleton,
} from "@/components/gallery/artwork-grid";

export default async function GalleryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const nav = await getTranslations("nav");
  const [themes, categories] = await Promise.all([
    listThemes(),
    listCategories(),
  ]);
  const l = locale as Locale;

  return (
    <div className="container-page py-10 sm:py-16">
      <h1 className="text-3xl sm:text-4xl text-ink mb-6 sm:mb-10">{nav("artworks")}</h1>

      {/* Two filters, both plain links rather than JS controls, so each
          filtered view is crawlable and shareable. A category says what a
          piece IS; a theme says what it is ABOUT. Which combinations are
          indexable is governed by the facet policy in section 8.1. */}
      <Suspense fallback={null}>
        <CategoryFilter
          categories={categories}
          locale={l}
          searchParams={searchParams}
        />
      </Suspense>

      <Suspense fallback={null}>
        <ThemeFilter themes={themes} locale={l} searchParams={searchParams} />
      </Suspense>

      {/* Only the results depend on searchParams, so the shell above stays
          static and this streams in. */}
      <Suspense fallback={<ArtworkGridSkeleton />}>
        <Results searchParams={searchParams} locale={l} />
      </Suspense>
    </div>
  );
}

/** Shared pill styling, so the two filter rows cannot drift apart. */
function pillClass(active: boolean): string {
  return `inline-block rounded-lg border px-3 py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors ${
    active
      ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
      : "border-stone-300 bg-white text-ink-muted hover:border-[#0a0a0a] hover:text-ink"
  }`;
}

async function CategoryFilter({
  categories,
  locale,
  searchParams,
}: {
  categories: Awaited<ReturnType<typeof listCategories>>;
  locale: Locale;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const active = sp.category;

  // Carried through so choosing a category does not silently drop the theme
  // the visitor already picked, and vice versa.
  const theme = sp.theme;

  return (
    <nav
      aria-label={locale === "ne" ? "वर्गअनुसार छान्नुहोस्" : "Filter by category"}
      className="mb-3 sm:mb-4"
    >
      <ul className="flex overflow-x-auto gap-2 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <li className="shrink-0">
          <Link
            href={{ pathname: "/artworks", query: theme ? { theme } : {} }}
            aria-current={!active ? "true" : undefined}
            className={pillClass(!active)}
          >
            {locale === "ne" ? "सबै वर्ग" : "All work"}
          </Link>
        </li>
        {categories.map((category) => {
          const slug = slugFor(category, locale);
          const name = localise(category, "name", locale);
          const isActive = active === slug;
          return (
            <li key={category.id} className="shrink-0">
              <Link
                href={{
                  pathname: "/artworks",
                  query: theme ? { category: slug, theme } : { category: slug },
                }}
                lang={name.lang}
                aria-current={isActive ? "true" : undefined}
                className={pillClass(isActive)}
              >
                {name.value}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

async function ThemeFilter({
  themes,
  locale,
  searchParams,
}: {
  themes: Awaited<ReturnType<typeof listThemes>>;
  locale: Locale;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const active = sp.theme;

  // Carried through, so picking a theme does not drop the category the
  // visitor already chose.
  const category = sp.category;

  return (
    <nav
      aria-label={locale === "ne" ? "विषयअनुसार छान्नुहोस्" : "Filter by theme"}
      className="mb-8 sm:mb-10"
    >
      <ul className="flex overflow-x-auto gap-2 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <li className="shrink-0">
          <Link
            href={{ pathname: "/artworks", query: category ? { category } : {} }}
            aria-current={!active ? "true" : undefined}
            className={pillClass(!active)}
          >
            {locale === "ne" ? "सबै विषय" : "All themes"}
          </Link>
        </li>
        {themes.map((theme) => {
          const slug = slugFor(theme, locale);
          const name = localise(theme, "name", locale);
          const isActive = active === slug;
          return (
            <li key={theme.id} className="shrink-0">
              <Link
                href={{
                  pathname: "/artworks",
                  query: category ? { theme: slug, category } : { theme: slug },
                }}
                lang={name.lang}
                aria-current={isActive ? "true" : undefined}
                className={pillClass(isActive)}
              >
                {name.value}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

async function Results({
  searchParams,
  locale,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
  locale: Locale;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);

  const filters: GalleryFilters = {
    q: sp.q,
    theme: sp.theme,
    category: sp.category,
    place: sp.place,
    sizeBand: sp.size,
    availability:
      sp.availability === "available" || sp.availability === "sold"
        ? sp.availability
        : undefined,
    sort:
      sp.sort === "price-asc" || sp.sort === "price-desc" ? sp.sort : "newest",
  };

  return (
    <ArtworkGrid
      filters={filters}
      page={page}
      locale={locale}
      query={sp}
    />
  );
}
