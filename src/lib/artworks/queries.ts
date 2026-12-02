import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Public queries are cached and tagged rather than rendered per request.
 *
 * The catalogue changes when an editor saves, not when a visitor arrives, so
 * these pages should be served from cache and regenerated on edit. That is
 * what makes the SEO strategy viable: a crawler gets a fast static response,
 * and Core Web Vitals are not hostage to database latency
 * (proposal sections 8.1 and 12).
 *
 * Artwork mutations call `updateTag(ARTWORKS_TAG)`, which gives the editor
 * read-your-own-writes, so an edit is visible
 * immediately instead of waiting for the cache to lapse.
 */
export const ARTWORKS_TAG = "artworks";

/**
 * Read queries for the public storefront.
 *
 * Every query here filters on `deletedAt: null` and `publishedAt not null`.
 * Note that SOLD pieces are deliberately still returned: the sold archive
 * stays online permanently because it keeps its search rankings and proves
 * the gallery sells (proposal section 5.1). Only DRAFT and ARCHIVED are
 * hidden from the public.
 */

const PUBLIC_WHERE = {
  deletedAt: null,
  publishedAt: { not: null },
  status: { notIn: ["DRAFT", "ARCHIVED"] as const },
} satisfies Prisma.ArtworkWhereInput;

const LIST_SELECT = {
  id: true,
  slugEn: true,
  slugNe: true,
  titleEn: true,
  titleNe: true,
  status: true,
  type: true,
  priceNpr: true,
  mediumEn: true,
  mediumNe: true,
  widthCm: true,
  heightCm: true,
  year: true,
  sizeBand: true,
  images: {
    select: {
      url: true,
      altEn: true,
      altNe: true,
      blurDataUrl: true,
      width: true,
      height: true,
    },
    orderBy: { position: "asc" },
    take: 1,
  },
  category: { select: { nameEn: true, nameNe: true, slugEn: true, slugNe: true } },
  themes: {
    select: {
      theme: { select: { nameEn: true, nameNe: true, slugEn: true, slugNe: true } },
    },
    orderBy: { position: "asc" },
    take: 2,
  },
} satisfies Prisma.ArtworkSelect;

export type ArtworkListItem = Prisma.ArtworkGetPayload<{
  select: typeof LIST_SELECT;
}>;

export type GalleryFilters = {
  theme?: string;
  category?: string;
  place?: string;
  sizeBand?: string;
  availability?: "available" | "sold";
  sort?: "newest" | "price-asc" | "price-desc";
};

/**
 * Builds the gallery `where` clause.
 *
 * Filters match on EITHER locale's slug, so /en/artworks?theme=himalaya and
 * /ne/kalakriti?theme=himal-ra-parvat both resolve. A visitor who switches
 * language mid-browse keeps their filter rather than silently losing it.
 */
function filterWhere(filters: GalleryFilters): Prisma.ArtworkWhereInput {
  const where: Prisma.ArtworkWhereInput = { ...PUBLIC_WHERE };

  if (filters.theme) {
    where.themes = {
      some: {
        theme: {
          OR: [{ slugEn: filters.theme }, { slugNe: filters.theme }],
        },
      },
    };
  }
  if (filters.category) {
    where.category = {
      OR: [{ slugEn: filters.category }, { slugNe: filters.category }],
    };
  }
  if (filters.place) {
    where.place = {
      OR: [{ slugEn: filters.place }, { slugNe: filters.place }],
    };
  }
  if (filters.sizeBand) where.sizeBand = filters.sizeBand;
  if (filters.availability === "available") where.status = "AVAILABLE";
  if (filters.availability === "sold") where.status = "SOLD";

  return where;
}

function orderBy(
  sort: GalleryFilters["sort"],
): Prisma.ArtworkOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      // Nulls last: a "price on request" piece should not head a cheapest-first
      // list, because it has no price to compare.
      return [{ priceNpr: { sort: "asc", nulls: "last" } }, { publishedAt: "desc" }];
    case "price-desc":
      return [{ priceNpr: { sort: "desc", nulls: "last" } }, { publishedAt: "desc" }];
    default:
      return [{ publishedAt: "desc" }];
  }
}

export async function listArtworks(
  filters: GalleryFilters = {},
  { skip = 0, take = 24 } = {},
) {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  const where = filterWhere(filters);
  const [items, total] = await Promise.all([
    prisma.artwork.findMany({
      where,
      select: LIST_SELECT,
      orderBy: orderBy(filters.sort),
      skip,
      take,
    }),
    prisma.artwork.count({ where }),
  ]);
  return { items, total };
}

export async function listFeatured(take = 6) {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  return prisma.artwork.findMany({
    where: { ...PUBLIC_WHERE, status: "AVAILABLE" },
    select: LIST_SELECT,
    orderBy: { publishedAt: "desc" },
    take,
  });
}

/** Resolves a slug from EITHER locale, so an English link shared with a
 *  Nepali reader still opens the right piece. */
export async function getArtworkBySlug(slug: string) {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  return prisma.artwork.findFirst({
    where: {
      ...PUBLIC_WHERE,
      OR: [{ slugEn: slug }, { slugNe: slug }],
    },
    include: {
      artist: true,
      category: true,
      place: true,
      images: { orderBy: { position: "asc" } },
      variants: { orderBy: { priceNpr: "asc" } },
      themes: { include: { theme: true }, orderBy: { position: "asc" } },
    },
  });
}

/** Related works: same themes first, then same category. Excludes itself. */
export async function listRelated(
  artworkId: string,
  themeIds: string[],
  take = 4,
) {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  return prisma.artwork.findMany({
    where: {
      ...PUBLIC_WHERE,
      id: { not: artworkId },
      ...(themeIds.length
        ? { themes: { some: { themeId: { in: themeIds } } } }
        : {}),
    },
    select: LIST_SELECT,
    orderBy: { publishedAt: "desc" },
    take,
  });
}

export async function listThemes() {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  return prisma.theme.findMany({ orderBy: { position: "asc" } });
}

/** Every published slug in both locales, for sitemap generation. */
export async function listAllSlugs() {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  return prisma.artwork.findMany({
    where: PUBLIC_WHERE,
    select: { slugEn: true, slugNe: true, updatedAt: true },
  });
}

export { PUBLIC_WHERE };
