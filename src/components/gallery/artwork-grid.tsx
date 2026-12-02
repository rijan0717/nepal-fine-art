import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { listArtworks, type GalleryFilters } from "@/lib/artworks/queries";
import { ArtworkCard } from "./artwork-card";

const PAGE_SIZE = 24;

/**
 * The filtered results.
 *
 * Split out from the page so the gallery shell — heading, theme filter,
 * footer — can be prerendered as static HTML while only this part depends on
 * searchParams and streams in. Without the split, one query string makes the
 * entire page dynamic and the gallery loses its static shell.
 */
export async function ArtworkGrid({
  filters,
  page,
  locale,
  query,
}: {
  filters: GalleryFilters;
  page: number;
  locale: Locale;
  query: Record<string, string | undefined>;
}) {
  const { items, total } = await listArtworks(filters, {
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const pages = Math.ceil(total / PAGE_SIZE);

  if (items.length === 0) {
    return (
      <div className="border border-line p-12 text-center">
        <p className="text-ink-muted">
          {locale === "ne"
            ? "यस छनोटमा कुनै कलाकृति फेला परेन।"
            : "No works match this selection."}
        </p>
        <Link
          href="/artworks"
          className="mt-4 inline-block text-sm text-ink underline underline-offset-4"
        >
          {locale === "ne" ? "सबै हेर्नुहोस्" : "See everything"}
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="sr-only" role="status">
        {total} {total === 1 ? "work" : "works"}
      </p>

      <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((artwork, i) => (
          <ArtworkCard
            key={artwork.id}
            artwork={artwork}
            locale={locale}
            priority={i === 0}
          />
        ))}
      </div>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-16 flex items-center gap-3">
          {page > 1 && (
            <Link
              href={{
                pathname: "/artworks",
                query: { ...query, page: String(page - 1) },
              }}
              className="border border-line px-4 py-2 text-sm hover:border-ink transition-colors"
            >
              {locale === "ne" ? "अघिल्लो" : "Previous"}
            </Link>
          )}
          <span className="text-sm text-ink-muted tabular-nums">
            {page} / {pages}
          </span>
          {page < pages && (
            <Link
              href={{
                pathname: "/artworks",
                query: { ...query, page: String(page + 1) },
              }}
              className="border border-line px-4 py-2 text-sm hover:border-ink transition-colors"
            >
              {locale === "ne" ? "अर्को" : "Next"}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

/** Placeholder matching the grid's shape, so nothing shifts when it arrives. */
export function ArtworkGridSkeleton() {
  return (
    <div
      className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] bg-paper-sunk" />
          <div className="pt-3 space-y-2">
            <div className="h-3 w-20 bg-paper-sunk" />
            <div className="h-5 w-3/4 bg-paper-sunk" />
            <div className="h-3 w-1/2 bg-paper-sunk" />
          </div>
        </div>
      ))}
    </div>
  );
}
