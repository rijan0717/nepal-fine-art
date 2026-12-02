import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { listThemes, type GalleryFilters } from "@/lib/artworks/queries";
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
  const themes = await listThemes();
  const l = locale as Locale;

  return (
    <div className="mx-auto max-w-7xl px-4 py-16">
      <h1 className="text-4xl text-ink mb-10">{nav("artworks")}</h1>

      {/* Theme filter. Plain links rather than a JS control, so each filtered
          view is crawlable and shareable. Which combinations are indexable is
          governed by the facet policy in proposal section 8.1. */}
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

  return (
    <nav aria-label="Filter by theme" className="mb-10">
      <ul className="flex flex-wrap gap-2">
        <li>
          <Link
            href="/artworks"
            aria-current={!active ? "true" : undefined}
            className={`inline-block border px-3 py-1.5 text-sm transition-colors ${
              !active
                ? "border-ink text-ink"
                : "border-line text-ink-muted hover:border-ink-faint"
            }`}
          >
            {locale === "ne" ? "सबै" : "All"}
          </Link>
        </li>
        {themes.map((theme) => {
          const slug = slugFor(theme, locale);
          const name = localise(theme, "name", locale);
          const isActive = active === slug;
          return (
            <li key={theme.id}>
              <Link
                href={{ pathname: "/artworks", query: { theme: slug } }}
                lang={name.lang}
                aria-current={isActive ? "true" : undefined}
                className={`inline-block border px-3 py-1.5 text-sm transition-colors ${
                  isActive
                    ? "border-ink text-ink"
                    : "border-line text-ink-muted hover:border-ink-faint"
                }`}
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
