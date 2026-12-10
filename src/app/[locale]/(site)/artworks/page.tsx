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
import { FilterGroup } from "@/components/gallery/filter-group";
import { FilterPanel } from "@/components/gallery/filter-panel";
import { GalleryToolbar } from "@/components/gallery/gallery-toolbar";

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

      {/* The filters stand in a column beside the results rather than in rows
          above them. Stacked, four rows of pills pushed the first work most of
          a screen down, and the colour row — the one people furnishing a room
          reach for — sat below the fold on every laptop. A column also stops
          the rows reflowing into one another as the catalogue grows.

          Everything in it is still a plain link, so each filtered view is
          crawlable and shareable. A category says what a piece IS; a theme
          says what it is ABOUT; a size says whether it will fit the wall the
          visitor has in mind; a colour is how people who are furnishing a room
          actually shop. Which combinations are indexable is governed by the
          facet policy in section 8.1. */}
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-14">
        <Suspense fallback={null}>
          <Filters
            categories={categories}
            themes={themes}
            locale={l}
            searchParams={searchParams}
          />
        </Suspense>

        {/* `min-w-0` so a long title in the results cannot widen the track and
            squeeze the filter column. */}
        <div className="min-w-0">
          <Suspense fallback={null}>
            <Toolbar searchParams={searchParams} locale={l} />
          </Suspense>

          {/* Only the results depend on searchParams, so the shell above stays
              static and this streams in. */}
          <Suspense fallback={<ArtworkGridSkeleton />}>
            <Results searchParams={searchParams} locale={l} />
          </Suspense>
        </div>
      </div>
    </div>
  );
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

/**
 * The parameters the panel considers its own.
 *
 * `q`, `sort` and `view` are absent on purpose: clearing the filters should
 * widen the results, not throw away what the visitor searched for or the
 * order they chose to read it in.
 */
const FACET_PARAMS = [
  "category",
  "theme",
  "size",
  "colour",
  "availability",
  "place",
] as const;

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
 * One group of filter options in the panel.
 *
 * All four groups render through this, so a change to the markup — the focus
 * order, the way the chosen option is announced, what a collapsed group looks
 * like — reaches every one of them at once. Only the opening and closing is
 * client code, in `FilterGroup`; the options themselves are built here, on
 * the server, and stay plain links.
 *
 * They read as a radio group rather than the checkboxes a shop usually shows,
 * because that is what they are — one category at a time, not several. A
 * checkbox beside a control that clears the previous choice would be a lie
 * about what pressing it does.
 */
function FilterOptions({
  param,
  heading,
  options,
  allLabel,
  active,
  searchParams,
}: {
  param: string;
  heading: string;
  options: FilterOption[];
  allLabel: string;
  active: string | undefined;
  searchParams: Record<string, string | undefined>;
}) {
  const rows: (FilterOption & { isActive: boolean })[] = [
    { value: "", label: allLabel, isActive: !active },
    ...options.map((option) => ({
      ...option,
      isActive: active === option.value,
    })),
  ];

  return (
    <FilterGroup heading={heading}>
      <ul className="space-y-0.5">
        {rows.map((row) => (
          <li key={row.value || "__all"}>
            <Link
              href={{
                pathname: "/artworks",
                query: queryWith(searchParams, param, row.value || undefined),
              }}
              lang={row.lang}
              aria-label={row.spokenAs}
              aria-current={row.isActive ? "true" : undefined}
              className={`-mx-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
                row.isActive
                  ? "text-ink font-medium"
                  : "text-ink-muted hover:bg-stone-100 hover:text-ink"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-colors ${
                  row.isActive ? "border-[#0a0a0a]" : "border-stone-300"
                }`}
              >
                {row.isActive && (
                  <span className="h-2 w-2 rounded-full bg-[#0a0a0a]" />
                )}
              </span>

              {row.swatch && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: row.swatch }}
                  className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
                />
              )}

              <span className="min-w-0">{row.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </FilterGroup>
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

/**
 * Every filter the gallery offers, in one column.
 *
 * The four rows were four components awaiting `searchParams` apiece. They are
 * one now because they share a shell: the heading, the count and the clear
 * link all have to agree with what the groups below them are showing, and
 * four independent streams cannot be counted.
 */
async function Filters({
  categories,
  themes,
  locale,
  searchParams,
}: {
  categories: Awaited<ReturnType<typeof listCategories>>;
  themes: Awaited<ReturnType<typeof listThemes>>;
  locale: Locale;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const t = await getTranslations("gallery");
  const ne = locale === "ne";

  // Normalised through the same parsers the query uses, so `?size=SMALL` and
  // `?size=small` light up the same option rather than filtering the results
  // while leaving the panel looking untouched.
  const band = parseSizeBand(sp.size);
  const activeSize = SIZE_BANDS.find((b) => b.band === band)?.slug;
  const activeColour = parseColourFamily(sp.colour);

  // Only the families the catalogue actually contains, in the canonical order
  // rather than whatever order the database returned them in.
  const present = new Set(await listColourFamilies());
  const colours = COLOUR_FAMILIES.filter((c) => present.has(c.family));

  const activeCount = FACET_PARAMS.filter((param) => {
    if (param === "size") return activeSize !== undefined;
    if (param === "colour") return activeColour !== undefined;
    return Boolean(sp[param]);
  }).length;

  // What survives "clear filters": everything that is not a facet.
  const cleared: Record<string, string> = {};
  for (const [key, value] of Object.entries(sp)) {
    if ((FACET_PARAMS as readonly string[]).includes(key)) continue;
    if (key === "page" || value === undefined || value === "") continue;
    cleared[key] = value;
  }

  return (
    <FilterPanel
      title={ne ? "छान्नुहोस्" : "Filters"}
      showLabel={ne ? "छान्नुहोस्" : "Filters"}
      closeLabel={ne ? "बन्द गर्नुहोस्" : "Close filters"}
      doneLabel={ne ? "नतिजा हेर्नुहोस्" : "Show results"}
      activeCount={activeCount}
      clearSlot={
        activeCount > 0 ? (
          <Link
            href={{ pathname: "/artworks", query: cleared }}
            className="text-sm text-ink-muted underline underline-offset-4 transition-colors hover:text-ink"
          >
            {ne ? "सबै हटाउनुहोस्" : "Clear filters"}
          </Link>
        ) : undefined
      }
    >
      <FilterOptions
        param="category"
        active={sp.category}
        searchParams={sp}
        heading={ne ? "वर्ग" : "Category"}
        allLabel={ne ? "सबै वर्ग" : "All work"}
        options={categories.map((category) => {
          const name = localise(category, "name", locale);
          return {
            value: slugFor(category, locale),
            label: name.value,
            lang: name.lang,
          };
        })}
      />

      <FilterOptions
        param="theme"
        active={sp.theme}
        searchParams={sp}
        heading={ne ? "विषय" : "Theme"}
        allLabel={ne ? "सबै विषय" : "All themes"}
        options={themes.map((theme) => {
          const name = localise(theme, "name", locale);
          return {
            value: slugFor(theme, locale),
            label: name.value,
            lang: name.lang,
          };
        })}
      />

      <FilterOptions
        param="size"
        active={activeSize}
        searchParams={sp}
        heading={ne ? "आकार" : "Size"}
        allLabel={t("anySize")}
        options={SIZE_BANDS.map((b) => ({
          value: b.slug,
          label: t(SIZE_KEYS[b.band].label),
          spokenAs: t(SIZE_KEYS[b.band].spokenAs),
        }))}
      />

      {/* One swatch is not a filter, it is a label for the whole catalogue. */}
      {colours.length >= 2 && (
        <FilterOptions
          param="colour"
          active={activeColour}
          searchParams={sp}
          heading={ne ? "रङ" : "Colour"}
          allLabel={t("anyColour")}
          options={colours.map(({ family, swatch }) => ({
            value: family,
            label: t(`colour_${family}`),
            swatch,
          }))}
        />
      )}
    </FilterPanel>
  );
}

/**
 * The sorts on offer, and nothing else.
 *
 * An allowlist rather than a cast, because this string reaches a Mongo
 * sort through `sortFor` — see the note on `GalleryFilters["sort"]` for
 * why "popularity" and "best selling" are absent rather than faked.
 */
const SORTS = ["newest", "price-asc", "price-desc", "title-asc"] as const;
type Sort = (typeof SORTS)[number];

function parseSort(raw: string | undefined): Sort {
  return (SORTS as readonly string[]).includes(raw ?? "")
    ? (raw as Sort)
    : "newest";
}

/** Grid unless the visitor asked for the list. */
function parseView(raw: string | undefined): "grid" | "list" {
  return raw === "list" ? "list" : "grid";
}

const SORT_LABELS: Record<Sort, { en: string; ne: string }> = {
  newest: { en: "Latest", ne: "नयाँ पहिले" },
  "price-asc": { en: "Price: low to high", ne: "मूल्य: कमदेखि बढी" },
  "price-desc": { en: "Price: high to low", ne: "मूल्य: बढीदेखि कम" },
  "title-asc": { en: "Title: A to Z", ne: "शीर्षक: A–Z" },
};

async function Toolbar({
  searchParams,
  locale,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
  locale: Locale;
}) {
  const sp = await searchParams;
  const ne = locale === "ne";

  return (
    <GalleryToolbar
      view={parseView(sp.view)}
      sort={parseSort(sp.sort)}
      // `undefined` for the default, so the grid and the newest-first
      // order leave no trace in the address bar. One view, one URL.
      gridHref={{ pathname: "/artworks", query: queryWith(sp, "view", undefined) }}
      listHref={{ pathname: "/artworks", query: queryWith(sp, "view", "list") }}
      sortOptions={SORTS.map((value) => ({
        value,
        label: ne ? SORT_LABELS[value].ne : SORT_LABELS[value].en,
        href: {
          pathname: "/artworks" as const,
          query: queryWith(sp, "sort", value === "newest" ? undefined : value),
        },
      }))}
      labels={{
        region: ne ? "देखाउने तरिका" : "How results are shown",
        gridView: ne ? "ग्रिडमा हेर्नुहोस्" : "Grid view",
        listView: ne ? "सूचीमा हेर्नुहोस्" : "List view",
        sortBy: ne ? "क्रम" : "Sort",
      }}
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
    sort: parseSort(sp.sort),
  };

  return (
    <ArtworkGrid
      filters={filters}
      page={page}
      locale={locale}
      query={sp}
      view={parseView(sp.view)}
    />
  );
}
