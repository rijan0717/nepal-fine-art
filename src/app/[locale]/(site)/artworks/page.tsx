import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import {
  listCategories,
  listColourFamilies,
  listThemes,
  type GalleryFilters,
} from "@/lib/artworks/queries";
import { SIZE_BANDS, parseSizeBand, type SizeBand } from "@/lib/artworks/schema";
import { COLOUR_FAMILIES, parseColourFamily } from "@/lib/media/palette";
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

      {/* Three filters, all plain links rather than JS controls, so each
          filtered view is crawlable and shareable. A category says what a
          piece IS; a theme says what it is ABOUT; a size says whether it
          will fit the wall the visitor has in mind; a colour is how people
          who are furnishing a room actually shop. Which combinations are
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

      <Suspense fallback={null}>
        <SizeFilter searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <ColourFilter searchParams={searchParams} />
      </Suspense>

      {/* Only the results depend on searchParams, so the shell above stays
          static and this streams in. */}
      <Suspense fallback={<ArtworkGridSkeleton />}>
        <Results searchParams={searchParams} locale={l} />
      </Suspense>
    </div>
  );
}

/** Shared pill styling, so the filter rows cannot drift apart. */
function pillClass(active: boolean): string {
  return `inline-block rounded-lg border px-3 py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors ${
    active
      ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
      : "border-stone-300 bg-white text-ink-muted hover:border-[#0a0a0a] hover:text-ink"
  }`;
}

/**
 * The query behind a filter link.
 *
 * Every parameter the visitor has already chosen is carried through, so
 * choosing a size does not quietly discard their category, their search text
 * or their sort order. Only `page` is deliberately dropped: page three of the
 * whole gallery is rarely page three of a narrower set, and carrying it over
 * lands them on an empty page.
 */
function queryWith(
  searchParams: Record<string, string | undefined>,
  param: string,
  value: string | undefined,
): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, existing] of Object.entries(searchParams)) {
    if (key === param || key === "page") continue;
    if (existing === undefined || existing === "") continue;
    query[key] = existing;
  }
  if (value) query[param] = value;
  return query;
}

type FilterOption = {
  /** The value this option puts in the query string. */
  value: string;
  label: string;
  /** Set when the label is not written in the page's language. */
  lang?: string;
  /** Spoken name, where the visible label alone is not specific enough. It
   *  begins with the visible label, so saying the label still activates the
   *  link under voice control. */
  spokenAs?: string;
  /** A colour to draw beside the label. Decorative: the name is still the
   *  label, so the option works without colour vision and when the swatch
   *  fails to paint. */
  swatch?: string;
};

/**
 * One row of filter pills. All three rows render through this, so a change to
 * the markup — the focus order, the scrolling behaviour at phone widths, the
 * way the chosen pill is announced — reaches every one of them at once.
 */
function FilterRow({
  param,
  options,
  allLabel,
  ariaLabel,
  active,
  searchParams,
  className,
}: {
  param: string;
  options: FilterOption[];
  allLabel: string;
  ariaLabel: string;
  active: string | undefined;
  searchParams: Record<string, string | undefined>;
  className: string;
}) {
  return (
    <nav aria-label={ariaLabel} className={className}>
      <ul className="flex overflow-x-auto gap-2 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <li className="shrink-0">
          <Link
            href={{
              pathname: "/artworks",
              query: queryWith(searchParams, param, undefined),
            }}
            aria-current={!active ? "true" : undefined}
            className={pillClass(!active)}
          >
            {allLabel}
          </Link>
        </li>
        {options.map((option) => {
          const isActive = active === option.value;
          return (
            <li key={option.value} className="shrink-0">
              <Link
                href={{
                  pathname: "/artworks",
                  query: queryWith(searchParams, param, option.value),
                }}
                lang={option.lang}
                aria-label={option.spokenAs}
                aria-current={isActive ? "true" : undefined}
                className={`${pillClass(isActive)} ${option.swatch ? "inline-flex items-center gap-1.5" : ""}`}
              >
                {option.swatch && (
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: option.swatch }}
                    className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
                  />
                )}
                {option.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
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

  return (
    <FilterRow
      param="category"
      active={sp.category}
      searchParams={sp}
      className="mb-3 sm:mb-4"
      ariaLabel={locale === "ne" ? "वर्गअनुसार छान्नुहोस्" : "Filter by category"}
      allLabel={locale === "ne" ? "सबै वर्ग" : "All work"}
      options={categories.map((category) => {
        const name = localise(category, "name", locale);
        return {
          value: slugFor(category, locale),
          label: name.value,
          lang: name.lang,
        };
      })}
    />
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

  return (
    <FilterRow
      param="theme"
      active={sp.theme}
      searchParams={sp}
      className="mb-3 sm:mb-4"
      ariaLabel={locale === "ne" ? "विषयअनुसार छान्नुहोस्" : "Filter by theme"}
      allLabel={locale === "ne" ? "सबै विषय" : "All themes"}
      options={themes.map((theme) => {
        const name = localise(theme, "name", locale);
        return {
          value: slugFor(theme, locale),
          label: name.value,
          lang: name.lang,
        };
      })}
    />
  );
}

/** Catalogue keys per band, keyed by the band itself so that adding one to
 *  SIZE_BANDS fails the build until it has been given a label. */
const SIZE_KEYS: Record<SizeBand, { label: string; spokenAs: string }> = {
  SMALL: { label: "sizeSmall", spokenAs: "sizeSmallRange" },
  MEDIUM: { label: "sizeMedium", spokenAs: "sizeMediumRange" },
  LARGE: { label: "sizeLarge", spokenAs: "sizeLargeRange" },
  STATEMENT: { label: "sizeStatement", spokenAs: "sizeStatementRange" },
};

async function SizeFilter({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const t = await getTranslations("gallery");

  // Normalised through the same parser the query uses, so `?size=SMALL` and
  // `?size=small` light up the same pill rather than filtering the results
  // while leaving the row looking untouched.
  const band = parseSizeBand(sp.size);
  const active = SIZE_BANDS.find((b) => b.band === band)?.slug;

  return (
    <FilterRow
      param="size"
      active={active}
      searchParams={sp}
      className="mb-3 sm:mb-4"
      ariaLabel={t("filterBySize")}
      allLabel={t("anySize")}
      options={SIZE_BANDS.map((b) => ({
        value: b.slug,
        label: t(SIZE_KEYS[b.band].label),
        spokenAs: t(SIZE_KEYS[b.band].spokenAs),
      }))}
    />
  );
}

async function ColourFilter({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const t = await getTranslations("gallery");

  // Only the families the catalogue actually contains, in the canonical
  // order rather than whatever order the database returned them in.
  const present = new Set(await listColourFamilies());
  const options = COLOUR_FAMILIES.filter((c) => present.has(c.family));

  // One swatch is not a filter, it is a label for the whole catalogue.
  if (options.length < 2) return null;

  return (
    <FilterRow
      param="colour"
      active={parseColourFamily(sp.colour)}
      searchParams={sp}
      className="mb-8 sm:mb-10"
      ariaLabel={t("filterByColour")}
      allLabel={t("anyColour")}
      options={options.map(({ family, swatch }) => ({
        value: family,
        label: t(`colour_${family}`),
        swatch,
      }))}
    />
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
    sizeBand: parseSizeBand(sp.size),
    colour: parseColourFamily(sp.colour),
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
