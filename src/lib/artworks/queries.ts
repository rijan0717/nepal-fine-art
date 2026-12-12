import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SortOrder } from "mongoose";
import type { BadgeTone } from "@/lib/badges/tones";
import { connectDb, Artwork, Category, Place, Theme } from "@/lib/db";

/**
 * Read queries for the public storefront.
 *
 * Every query filters on `deletedAt: null` and a set `publishedAt`. SOLD
 * pieces are deliberately still returned: the sold archive stays online
 * permanently because it keeps its search rankings and proves the gallery
 * sells (proposal section 5.1). Only DRAFT and ARCHIVED are hidden.
 *
 * Results come back `.lean()` and ids are stringified here. A Mongoose
 * document cannot cross from a Server Component into a Client Component —
 * it is not serialisable — so converting at this boundary rather than at
 * each call site keeps that mistake impossible to make.
 */

export const ARTWORKS_TAG = "artworks";

const PUBLIC_WHERE = {
  deletedAt: null,
  publishedAt: { $ne: null },
  status: { $nin: ["DRAFT", "ARCHIVED"] },
} as const;

const LIST_FIELDS =
  "slugEn slugNe titleEn titleNe summaryEn summaryNe status physicalLocation type orientation priceNpr compareAtNpr mediumEn mediumNe widthCm heightCm year sizeBand images themes badges";

export type ArtworkListItem = {
  id: string;
  slugEn: string;
  slugNe: string;
  titleEn: string;
  titleNe: string | null;
  /** The short description. Shown in the list view, where a row has the
   *  width for a sentence and the grid does not. */
  summaryEn: string | null;
  summaryNe: string | null;
  status: string;
  physicalLocation: string | null;
  type: string;
  priceNpr: number | null;
  compareAtNpr: number | null;
  mediumEn: string | null;
  mediumNe: string | null;
  widthCm: number | null;
  heightCm: number | null;
  year: number | null;
  sizeBand: string | null;
  orientation?: string | null;
  images: {
    url: string;
    altEn: string | null;
    altNe: string | null;
    blurDataUrl: string | null;
    width: number | null;
    height: number | null;
    focalX: number;
    focalY: number;
  }[];
  themes: {
    nameEn: string;
    nameNe: string | null;
    slugEn: string;
    slugNe: string;
  }[];
  /** Editorial labels, already filtered to the published ones. */
  badges: {
    id: string;
    nameEn: string;
    nameNe: string | null;
    tone: BadgeTone;
  }[];
};

export type GalleryFilters = {
  /** Free text from the header search box. */
  q?: string;
  theme?: string;
  category?: string;
  place?: string;
  sizeBand?: string;
  /** A colour family, not a colour. See `media/palette.ts`. */
  colour?: string;
  availability?: "available" | "sold";
  /**
   * ONLY WHAT THE DATA CAN ANSWER.
   *
   * No "popularity" and no "best selling": this catalogue sells
   * one-of-a-kind originals, so a sales count is 0 or 1 for almost every
   * record and an order built on it would be noise presented as a
   * ranking. A sort the shop cannot honestly compute does not belong in
   * the menu that offers it.
   */
  sort?: "newest" | "price-asc" | "price-desc" | "title-asc";
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Strips Mongo internals and stringifies ids so the result is serialisable. */
function toListItem(doc: any): ArtworkListItem {
  return {
    id: String(doc._id),
    slugEn: doc.slugEn,
    slugNe: doc.slugNe,
    titleEn: doc.titleEn,
    titleNe: doc.titleNe ?? null,
    summaryEn: doc.summaryEn ?? null,
    summaryNe: doc.summaryNe ?? null,
    status: doc.status,
    physicalLocation: doc.physicalLocation ?? null,
    type: doc.type,
    priceNpr: doc.priceNpr ?? null,
    compareAtNpr: doc.compareAtNpr ?? null,
    // Only populated badges survive. An id that was never populated, or
    // one whose badge has since been unpublished and filtered out by the
    // populate match, would otherwise arrive as a bare ObjectId and be
    // rendered as a pill with no name.
    badges: (doc.badges ?? [])
      .filter((b: any) => b && typeof b === "object" && "nameEn" in b)
      .map((b: any) => ({
        id: String(b._id),
        nameEn: b.nameEn,
        nameNe: b.nameNe ?? null,
        tone: (b.tone ?? "accent") as BadgeTone,
      })),
    mediumEn: doc.mediumEn ?? null,
    mediumNe: doc.mediumNe ?? null,
    widthCm: doc.widthCm ?? null,
    heightCm: doc.heightCm ?? null,
    year: doc.year ?? null,
    sizeBand: doc.sizeBand ?? null,
    orientation: doc.orientation ?? "AUTO",
    // Four, not one: the card cycles through a piece's other photographs
    // on hover, and a second request per card to find them would be
    // twenty requests for a grid. Four is what the hover shows before a
    // visitor has moved on, and caps what a long gallery page carries.
    images: (doc.images ?? []).slice(0, 4).map((i: any) => ({
      url: i.url,
      altEn: i.altEn ?? null,
      altNe: i.altNe ?? null,
      blurDataUrl: i.blurDataUrl ?? null,
      width: i.width ?? null,
      height: i.height ?? null,
      // Where the crop is anchored. Defaults to centre for images
      // uploaded before focus detection existed.
      focalX: i.focalX ?? 0.5,
      focalY: i.focalY ?? 0.5,
    })),
    themes: (doc.themes ?? [])
      .filter((t: any) => t && typeof t === "object" && "nameEn" in t)
      .map((t: any) => ({
        nameEn: t.nameEn,
        nameNe: t.nameNe ?? null,
        slugEn: t.slugEn,
        slugNe: t.slugNe,
      })),
  };
}

/**
 * Builds the gallery filter.
 *
 * Filters match on EITHER locale's slug, so /en/artworks?theme=himalaya and
 * /ne/kalakriti?theme=himal-ra-parvat both resolve. A visitor who switches
 * language mid-browse keeps their filter rather than silently losing it.
 */
async function buildFilter(filters: GalleryFilters): Promise<Record<string, any>> {
  const where: Record<string, any> = { ...PUBLIC_WHERE };

  if (filters.theme) {
    const theme = await Theme.findOne({
      $or: [{ slugEn: filters.theme }, { slugNe: filters.theme }],
    })
      .select("_id")
      .lean();
    // A slug matching nothing must return nothing, not everything.
    where.themes = theme ? theme._id : { $in: [] };
  }

  if (filters.category) {
    const category = await Category.findOne({
      $or: [{ slugEn: filters.category }, { slugNe: filters.category }],
    })
      .select("_id")
      .lean();
    where.category = category ? category._id : { $in: [] };
  }

  if (filters.place) {
    const place = await Place.findOne({
      $or: [{ slugEn: filters.place }, { slugNe: filters.place }],
    })
      .select("_id")
      .lean();
    where.place = place ? place._id : { $in: [] };
  }

  /**
   * Free text.
   *
   * A case-insensitive substring match across both languages' titles and
   * mediums, rather than a Mongo `$text` index. Two reasons: `$text`
   * stems for one language at a time and the catalogue is bilingual, and
   * a visitor searching a gallery types half a title — "everest",
   * "pashmina" — which is a substring, not a word stem.
   *
   * The input is ESCAPED before it reaches the regex. An unescaped `(`
   * from a search box is a thrown query at best; `.*.*.*` against a text
   * column is a denial of service.
   */
  if (filters.q) {
    const term = filters.q.trim().slice(0, 80);
    if (term) {
      const safe = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const like = { $regex: safe, $options: "i" };

      const [cats, themes, places] = await Promise.all([
        Category.find({ $or: [{ nameEn: like }, { nameNe: like }] })
          .select("_id")
          .lean(),
        Theme.find({ $or: [{ nameEn: like }, { nameNe: like }] })
          .select("_id")
          .lean(),
        Place.find({
          $or: [
            { nameEn: like },
            { nameNe: like },
            { district: like },
            { province: like },
          ],
        })
          .select("_id")
          .lean(),
      ]);

      const orFilters: Record<string, unknown>[] = [
        { titleEn: like },
        { titleNe: like },
        { mediumEn: like },
        { mediumNe: like },
        { storyEn: like },
        { storyNe: like },
      ];
      if (cats.length > 0) {
        orFilters.push({ category: { $in: cats.map((c) => c._id) } });
      }
      if (themes.length > 0) {
        orFilters.push({ themes: { $in: themes.map((t) => t._id) } });
      }
      if (places.length > 0) {
        orFilters.push({ place: { $in: places.map((p) => p._id) } });
      }
      where.$or = orFilters;
    }
  }

  if (filters.sizeBand) where.sizeBand = filters.sizeBand;
  if (filters.colour) where.palette = filters.colour;
  if (filters.availability === "available") where.status = "AVAILABLE";
  if (filters.availability === "sold") where.status = "SOLD";

  return where;
}

function sortFor(sort: GalleryFilters["sort"]): Record<string, SortOrder> {
  switch (sort) {
    case "price-asc":
      return { priceNpr: 1, publishedAt: -1 };
    case "price-desc":
      return { priceNpr: -1, publishedAt: -1 };
    case "title-asc":
      // English, because that is the field every record is guaranteed to
      // have — a Nepali title is optional and sorting on it would put
      // every untranslated work in one lump at the end.
      return { titleEn: 1 };
    default:
      return { publishedAt: -1 };
  }
}

export async function listArtworks(
  filters: GalleryFilters = {},
  { skip = 0, take = 24 } = {},
) {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const where = await buildFilter(filters);

  const [docs, total] = await Promise.all([
    Artwork.find(where)
      .select(LIST_FIELDS)
      .populate("themes", "nameEn nameNe slugEn slugNe")
      .populate({ path: "badges", match: { published: { $ne: false } }, select: "nameEn nameNe tone position", options: { sort: { position: 1 } } })
      .sort(sortFor(filters.sort))
      .skip(skip)
      .limit(take)
      .lean(),
    Artwork.countDocuments(where),
  ]);

  return { items: docs.map(toListItem), total };
}

export async function listFeatured(take = 6): Promise<ArtworkListItem[]> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();

  const withThemesAndBadges = (q: ReturnType<typeof Artwork.find>) =>
    q
      .select(LIST_FIELDS)
      .populate("themes", "nameEn nameNe slugEn slugNe")
      .populate({ path: "badges", match: { published: { $ne: false } }, select: "nameEn nameNe tone position", options: { sort: { position: 1 } } });

  /**
   * What the gallery chose, in the order it chose.
   *
   * `featuredPosition` first, then publication date, so a gallery that only
   * ticks boxes still gets a sensible order without having to number
   * anything — every unnumbered piece shares position 0 and falls back to
   * newest first.
   */
  const chosen = await withThemesAndBadges(
    Artwork.find({ ...PUBLIC_WHERE, status: "AVAILABLE", featured: true }),
  )
    .sort({ featuredPosition: 1, publishedAt: -1 })
    .limit(take)
    .lean();

  if (chosen.length >= take) return chosen.map(toListItem);

  /**
   * Topped up with the most recent work.
   *
   * A gallery that has not chosen anything yet sees exactly what it saw
   * before, and one that has chosen three still gets a full row rather than
   * a short one. The chosen pieces keep their place at the front.
   */
  const fill = await withThemesAndBadges(
    Artwork.find({
      ...PUBLIC_WHERE,
      status: "AVAILABLE",
      _id: { $nin: chosen.map((d) => d._id) },
    }),
  )
    .sort({ publishedAt: -1 })
    .limit(take - chosen.length)
    .lean();

  return [...chosen, ...fill].map(toListItem);
}

/**
 * Work for the home-page hero carousel.
 *
 * Its own shape rather than `ArtworkListItem`: the hero needs the story
 * text, which the grid does not, and the grid carries theme and price
 * fields the hero never shows. Selecting only what is displayed keeps the
 * payload of the page's largest component small.
 *
 * Only pieces that actually have a photograph. The hero is a slideshow of
 * images, so a piece still waiting on photography would contribute a
 * blank tone — worse than not being in the rotation at all. Availability
 * is deliberately NOT filtered: a sold piece is still the artist's best
 * work, and section 5.1 keeps sold work on the site.
 */
export type HeroArtwork = {
  id: string;
  slugEn: string;
  slugNe: string;
  titleEn: string;
  titleNe: string | null;
  storyEn: string | null;
  storyNe: string | null;
  mediumEn: string | null;
  mediumNe: string | null;
  year: number | null;
  status: string;
  image: {
    url: string;
    altEn: string | null;
    altNe: string | null;
    blurDataUrl: string | null;
    focalX: number;
    focalY: number;
  } | null;
};

export async function listHeroArtworks(take = 6): Promise<HeroArtwork[]> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const selectFields =
    "slugEn slugNe titleEn titleNe storyEn storyNe mediumEn mediumNe year status images";

  // Prefer photographed pieces; if none have images yet (e.g. a freshly
  // seeded catalogue), fall back to published pieces so the sliding hero
  // showcase still renders with studio frames.
  let docs: any[] = await Artwork.find({
    ...PUBLIC_WHERE,
    "images.0": { $exists: true },
  })
    .select(selectFields)
    .sort({ publishedAt: -1 })
    .limit(take)
    .lean();

  if (docs.length === 0) {
    docs = await Artwork.find(PUBLIC_WHERE)
      .select(selectFields)
      .sort({ publishedAt: -1 })
      .limit(take)
      .lean();
  }

  return docs.map((doc) => {
    const first = doc.images?.[0];
    return {
      id: String(doc._id),
      slugEn: doc.slugEn,
      slugNe: doc.slugNe,
      titleEn: doc.titleEn,
      titleNe: doc.titleNe ?? null,
      storyEn: doc.storyEn ?? null,
      storyNe: doc.storyNe ?? null,
      mediumEn: doc.mediumEn ?? null,
      mediumNe: doc.mediumNe ?? null,
      year: doc.year ?? null,
      status: doc.status,
      image: first
        ? {
            url: first.url,
            altEn: first.altEn ?? null,
            altNe: first.altNe ?? null,
            blurDataUrl: first.blurDataUrl ?? null,
            focalX: first.focalX ?? 0.5,
            focalY: first.focalY ?? 0.5,
          }
        : null,
    };
  });
}

/** Resolves a slug from EITHER locale, so an English link shared with a
 *  Nepali reader still opens the right piece. */
/**
 * One artwork document, as the detail page wants it.
 *
 * Shared by the public page and the admin preview so the two cannot
 * drift: a preview that maps its own fields is a preview that eventually
 * shows a field the shop does not, which defeats the point of having one.
 */
function toArtworkDetail(doc: any) {
  return {
    id: String(doc._id),
    slugEn: doc.slugEn as string,
    slugNe: doc.slugNe as string,
    titleEn: doc.titleEn as string,
    titleNe: (doc.titleNe ?? null) as string | null,
    storyEn: (doc.storyEn ?? null) as string | null,
    storyNe: (doc.storyNe ?? null) as string | null,
    mediumEn: (doc.mediumEn ?? null) as string | null,
    mediumNe: (doc.mediumNe ?? null) as string | null,
    seoTitleEn: (doc.seoTitleEn ?? null) as string | null,
    seoTitleNe: (doc.seoTitleNe ?? null) as string | null,
    seoDescEn: (doc.seoDescEn ?? null) as string | null,
    seoDescNe: (doc.seoDescNe ?? null) as string | null,
    status: doc.status as string,
    type: doc.type as string,
    orientation: (doc.orientation ?? "AUTO") as string,
    physicalLocation: doc.physicalLocation as string,
    priceNpr: (doc.priceNpr ?? null) as number | null,
    compareAtNpr: (doc.compareAtNpr ?? null) as number | null,
    badges: ((doc.badges ?? []) as any[])
      .filter((b) => b && typeof b === "object" && "nameEn" in b)
      .map((b) => ({
        id: String(b._id),
        nameEn: b.nameEn as string,
        nameNe: (b.nameNe ?? null) as string | null,
        tone: (b.tone ?? "accent") as BadgeTone,
      })),
    widthCm: (doc.widthCm ?? null) as number | null,
    heightCm: (doc.heightCm ?? null) as number | null,
    year: (doc.year ?? null) as number | null,
    // The narration, one track per language. Detail only: a card has
    // nowhere to put a player, and the list projection is deliberately
    // narrow.
    audioNarrationEnUrl: (doc.audioNarrationEnUrl ?? null) as string | null,
    audioNarrationNeUrl: (doc.audioNarrationNeUrl ?? null) as string | null,
    artist: {
      nameEn: (doc.artist?.nameEn ?? "") as string,
      nameNe: (doc.artist?.nameNe ?? null) as string | null,
      slug: (doc.artist?.slug ?? "") as string,
    },
    place: doc.place
      ? {
          nameEn: doc.place.nameEn as string,
          nameNe: (doc.place.nameNe ?? null) as string | null,
        }
      : null,
    themes: (doc.themes ?? []).map((t: any) => ({
      id: String(t._id),
      nameEn: t.nameEn as string,
      nameNe: (t.nameNe ?? null) as string | null,
      slugEn: t.slugEn as string,
      slugNe: t.slugNe as string,
    })),
    images: (doc.images ?? []).map((i: any) => ({
      id: String(i._id),
      url: i.url as string,
      thumbUrl: (i.thumbUrl ?? null) as string | null,
      altEn: (i.altEn ?? null) as string | null,
      altNe: (i.altNe ?? null) as string | null,
      blurDataUrl: (i.blurDataUrl ?? null) as string | null,
      width: (i.width ?? null) as number | null,
      height: (i.height ?? null) as number | null,
      focalX: typeof i.focalX === "number" ? i.focalX : 0.5,
      focalY: typeof i.focalY === "number" ? i.focalY : 0.5,
    })),
  };
}

/** The populate chain the detail mapping expects. Written once so a
 *  field added to one reader cannot be missing from the other. */
function withDetailRelations<T extends { populate: (...args: any[]) => T }>(
  query: T,
): T {
  return query
    .populate("artist")
    .populate("place")
    .populate("themes")
    .populate({
      path: "badges",
      match: { published: { $ne: false } },
      select: "nameEn nameNe tone position",
      options: { sort: { position: 1 } },
    });
}

export async function getArtworkBySlug(slug: string) {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const doc: any = await withDetailRelations(
    Artwork.findOne({
      ...PUBLIC_WHERE,
      $or: [{ slugEn: slug }, { slugNe: slug }],
    }),
  ).lean();

  if (!doc) return null;
  return toArtworkDetail(doc);
}

/**
 * The same artwork, by id, WITHOUT the published filter.
 *
 * For the admin's preview and nothing else — every caller must have
 * checked a role first; this function cannot, because it is the query
 * layer and has no session. It is deliberately NOT cached: an editor
 * pressing "Preview" straight after saving must see what they just
 * saved, and `cacheLife("hours")` would hand them the version from
 * before their edit and let them publish believing it was right.
 */
export async function getArtworkForPreview(id: string) {
  await connectDb();
  const doc: any = await withDetailRelations(
    Artwork.findOne({ _id: id, deletedAt: null }),
  ).lean();

  if (!doc) return null;
  return toArtworkDetail(doc);
}


export type ArtworkDetail = NonNullable<
  Awaited<ReturnType<typeof getArtworkBySlug>>
>;

/** Related works: same themes first. Excludes itself. */
export async function listRelated(
  artworkId: string,
  themeIds: string[],
  take = 4,
): Promise<ArtworkListItem[]> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Artwork.find({
    ...PUBLIC_WHERE,
    _id: { $ne: artworkId },
    ...(themeIds.length ? { themes: { $in: themeIds } } : {}),
  })
    .select(LIST_FIELDS)
    .populate("themes", "nameEn nameNe slugEn slugNe")
      .populate({ path: "badges", match: { published: { $ne: false } }, select: "nameEn nameNe tone position", options: { sort: { position: 1 } } })
    .sort({ publishedAt: -1 })
    .limit(take)
    .lean();

  return docs.map(toListItem);
}

/**
 * The colour families that actually occur in the published catalogue.
 *
 * The filter row is built from this rather than from the full list of
 * families, for the same reason the theme row is built from the themes that
 * exist: a swatch that leads to "nothing here" is a dead end, and a row of
 * them reads as a broken filter rather than an empty corner of the
 * catalogue. As work is photographed, swatches appear on their own.
 */
export async function listColourFamilies(): Promise<string[]> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const families = await Artwork.distinct("palette", PUBLIC_WHERE);
  return families.filter((f): f is string => typeof f === "string");
}

export async function listThemes() {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Theme.find().sort({ position: 1 }).lean();

  return docs.map((t) => ({
    id: String(t._id),
    slugEn: t.slugEn,
    slugNe: t.slugNe,
    nameEn: t.nameEn,
    nameNe: t.nameNe ?? null,
    descriptionEn: t.descriptionEn ?? null,
    descriptionNe: t.descriptionNe ?? null,
  }));
}

/**
 * The categories, in display order.
 *
 * A category says what a piece IS — a painting, a sketch, an antique — where
 * a theme says what it is ABOUT. Both filter the gallery, and both are
 * crawlable links rather than a JavaScript control, for the same reason the
 * theme filter is (proposal section 8.1).
 */
export async function listCategories() {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Category.find().sort({ position: 1 }).lean();

  return docs.map((c) => ({
    id: String(c._id),
    slugEn: c.slugEn,
    slugNe: c.slugNe,
    nameEn: c.nameEn,
    nameNe: c.nameNe ?? null,
    descriptionEn: c.descriptionEn ?? null,
    descriptionNe: c.descriptionNe ?? null,
    coverImageUrl: c.coverImageUrl ?? null,
  }));
}

/**
 * Themes with a cover image taken from a work inside each one.
 *
 * One aggregation rather than a query per theme: with a dozen themes the
 * naive version is a dozen round trips on a page that is otherwise
 * static, and it grows with the catalogue.
 *
 * A theme with no photographed work comes back with a null cover, and
 * the card falls back to a plain tone.
 */
export async function listThemesWithCovers() {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();

  const themes = await Theme.find().sort({ position: 1 }).lean();

  const covers = await Artwork.aggregate<{
    _id: unknown;
    url: string;
    blurDataUrl: string | null;
    focalX: number | null;
    focalY: number | null;
  }>([
    { $match: { ...PUBLIC_WHERE, "images.0": { $exists: true } } },
    { $sort: { publishedAt: -1 } },
    { $unwind: "$themes" },
    {
      $group: {
        _id: "$themes",
        url: { $first: { $arrayElemAt: ["$images.url", 0] } },
        blurDataUrl: { $first: { $arrayElemAt: ["$images.blurDataUrl", 0] } },
        focalX: { $first: { $arrayElemAt: ["$images.focalX", 0] } },
        focalY: { $first: { $arrayElemAt: ["$images.focalY", 0] } },
      },
    },
  ]);

  const coverByTheme = new Map(covers.map((c) => [String(c._id), c]));

  return themes.map((t) => {
    const cover = coverByTheme.get(String(t._id));
    return {
      id: String(t._id),
      slugEn: t.slugEn,
      slugNe: t.slugNe,
      nameEn: t.nameEn,
      nameNe: t.nameNe ?? null,
      descriptionEn: t.descriptionEn ?? null,
      descriptionNe: t.descriptionNe ?? null,
      cover: cover?.url
        ? {
            url: cover.url,
            blurDataUrl: cover.blurDataUrl ?? null,
            focalX: cover.focalX ?? 0.5,
            focalY: cover.focalY ?? 0.5,
          }
        : null,
    };
  });
}

/**
 * How many published works hang off each theme and each category.
 *
 * Its own cached query rather than a field on `listThemes`, because the
 * taxonomy lists are read on pages that do not care about counts — the
 * gallery's filter row, the sitemap — and an aggregate over every artwork
 * is not worth running for them.
 *
 * Counted from the artworks, not stored on the taxonomy: a denormalised
 * count is one forgotten decrement away from telling a visitor there are
 * twelve paintings behind a link that opens on three.
 */
export async function countsByTaxonomy(): Promise<{
  themes: Record<string, number>;
  categories: Record<string, number>;
}> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();

  const [themes, categories] = await Promise.all([
    Artwork.aggregate<{ _id: unknown; n: number }>([
      { $match: { ...PUBLIC_WHERE } },
      { $unwind: "$themes" },
      { $group: { _id: "$themes", n: { $sum: 1 } } },
    ]),
    Artwork.aggregate<{ _id: unknown; n: number }>([
      { $match: { ...PUBLIC_WHERE, category: { $ne: null } } },
      { $group: { _id: "$category", n: { $sum: 1 } } },
    ]),
  ]);

  return {
    themes: Object.fromEntries(themes.map((r) => [String(r._id), r.n])),
    categories: Object.fromEntries(categories.map((r) => [String(r._id), r.n])),
  };
}

/** Every published slug in both locales, for sitemap generation. */
export async function listAllSlugs() {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs: any[] = await Artwork.find(PUBLIC_WHERE)
    .select("slugEn slugNe updatedAt")
    .lean();

  return docs.map((d) => ({
    slugEn: d.slugEn as string,
    slugNe: d.slugNe as string,
    updatedAt: d.updatedAt as Date,
  }));
}

export { PUBLIC_WHERE };
