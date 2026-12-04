import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb, Artwork, Place } from "@/lib/db";
import { ARTWORKS_TAG, PUBLIC_WHERE } from "@/lib/artworks/queries";

/**
 * Reads for the places index, the place pages and the map.
 *
 * Tagged with `ARTWORKS_TAG` rather than a tag of their own: every figure
 * here is a count of published artwork, so publishing or archiving a piece is
 * exactly when these become stale. A second tag would mean remembering to
 * invalidate both from the artwork actions, and the one that gets forgotten
 * is the one nobody notices is wrong.
 *
 * Places with no published artwork are dropped from the public lists. A map
 * pin that leads to an empty gallery is worse than a smaller map.
 */

export type PlaceListItem = {
  id: string;
  slugEn: string;
  slugNe: string;
  nameEn: string;
  nameNe: string | null;
  descriptionEn: string | null;
  descriptionNe: string | null;
  /** English province name, as stored — it keys into PROVINCES by nameEn. */
  province: string | null;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  coverImageUrl: string | null;
  /** Published artworks painted at or of this place. */
  artworkCount: number;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

function toPlace(doc: any, artworkCount: number): PlaceListItem {
  return {
    id: String(doc._id),
    slugEn: doc.slugEn,
    slugNe: doc.slugNe,
    nameEn: doc.nameEn,
    nameNe: doc.nameNe ?? null,
    descriptionEn: doc.descriptionEn ?? null,
    descriptionNe: doc.descriptionNe ?? null,
    province: doc.province ?? null,
    district: doc.district ?? null,
    latitude: typeof doc.latitude === "number" ? doc.latitude : null,
    longitude: typeof doc.longitude === "number" ? doc.longitude : null,
    coverImageUrl: doc.coverImageUrl ?? null,
    artworkCount,
  };
}

/** How many published works each place has, keyed by place id. */
async function countsByPlace(): Promise<Map<string, number>> {
  const rows = await Artwork.aggregate<{ _id: unknown; n: number }>([
    { $match: { ...PUBLIC_WHERE, place: { $ne: null } } },
    { $group: { _id: "$place", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

export async function listPlaces(): Promise<PlaceListItem[]> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();

  const [docs, counts] = await Promise.all([
    Place.find().sort({ nameEn: 1 }).lean(),
    countsByPlace(),
  ]);

  return docs
    .map((doc) => toPlace(doc, counts.get(String(doc._id)) ?? 0))
    .filter((place) => place.artworkCount > 0);
}

/**
 * Every place, including those with nothing published yet.
 *
 * For the admin and for `generateStaticParams`, which must still produce a
 * page for a place whose first artwork is published after the build.
 */
export async function listAllPlaces(): Promise<PlaceListItem[]> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const [docs, counts] = await Promise.all([
    Place.find().sort({ nameEn: 1 }).lean(),
    countsByPlace(),
  ]);
  return docs.map((doc) => toPlace(doc, counts.get(String(doc._id)) ?? 0));
}

/** Matches either locale's slug, so switching language keeps the page. */
export async function getPlaceBySlug(
  slug: string,
): Promise<PlaceListItem | null> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("hours");

  await connectDb();
  const doc = await Place.findOne({
    $or: [{ slugEn: slug }, { slugNe: slug }],
  }).lean();
  if (!doc) return null;

  const counts = await countsByPlace();
  return toPlace(doc, counts.get(String(doc._id)) ?? 0);
}
