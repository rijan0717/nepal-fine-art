import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { listArtworks, type GalleryFilters } from "@/lib/artworks/queries";
import { Stagger, StaggerItem, Tap } from "@/components/animations";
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
  view = "grid",
}: {
  filters: GalleryFilters;
  page: number;
  locale: Locale;
  query: Record<string, string | undefined>;
  /** Chosen in the toolbar and carried in the query string. */
  view?: "grid" | "list";
}) {
  const { items, total } = await listArtworks(filters, {
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const pages = Math.ceil(total / PAGE_SIZE);

  const ne = locale === "ne";

  if (items.length === 0) {
    return (
      <div className="border border-line bg-paper px-6 py-20 text-center">
        <p className="text-2xl text-ink mb-2">
          {ne ? "यहाँ अहिले केही छैन।" : "Nothing here just yet."}
        </p>
        <p className="text-ink-muted max-w-sm mx-auto mb-7">
          {ne
            ? "यो छनोटमा कुनै कलाकृति मिलेन। सबै हेर्नुहोस्, वा तपाईंले खोज्नुभएको कुरा हामीलाई भन्नुहोस्।"
            : "No works match this selection. Browse everything, or tell us what you are looking for and we will let you know when something arrives."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/artworks"
            className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
          >
            {ne ? "सबै कलाकृति" : "See every work"}
          </Link>
          <Link
            href="/contact"
            className="border border-line px-6 py-3 text-sm text-ink hover:border-ink transition-colors"
          >
            {ne ? "सोध्नुहोस्" : "Tell us what you want"}
          </Link>
        </div>
      </div>
    );
  }

  /**
   * The grid steps up to four columns, but only when there is enough work
   * to fill them. Three pieces spread across four columns reads as a page
   * that failed to load rather than a small collection — so a short list
   * is centred at a comfortable width instead of stretched.
   */
  const isList = view === "list";

  const columns =
    items.length === 1
      ? "grid-cols-1 max-w-sm"
      : items.length === 2
        ? "grid-cols-2 max-w-3xl"
        : items.length === 3
          ? "grid-cols-2 lg:grid-cols-3"
          : "grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

  return (
    <>
      <p className="sr-only" role="status">
        {total} {total === 1 ? "work" : "works"}
      </p>

      {/* The one grid behind the gallery, the theme pages, the place
          pages and search, so staggering it here is what gives all of
          them the same arrival. */}
      <Stagger
        className={
          isList
            ? "flex flex-col divide-y divide-line border-y border-line"
            : `grid gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 ${columns} ${items.length < 3 ? "mx-auto" : ""}`
        }
      >
        {items.map((artwork, i) => (
          <StaggerItem
            key={artwork.id}
            /* Rows arrive from the left, cards rise from below: a list
               reads along its rows, and movement that agrees with the
               reading direction is the half of this that nobody
               notices. */
            direction={isList ? "left" : "up"}
            className={isList ? "py-5 sm:py-6" : undefined}
          >
            <Tap>
              <ArtworkCard
                artwork={artwork}
                locale={locale}
                priority={i === 0}
                layout={view}
              />
            </Tap>
          </StaggerItem>
        ))}
      </Stagger>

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
      className="grid gap-x-6 gap-y-12 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-hidden="true"
    >
      {Array.from({ length: 8 }).map((_, i) => (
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
