import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb, Artist } from "@/lib/db";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The artist record, cached.
 *
 * Wrapped in "use cache" for the same reason the artwork queries are: the
 * biography changes when an editor saves, not when a visitor arrives. An
 * uncached database read inside a page makes the whole route dynamic, which
 * would cost the artist page its prerender.
 */
export const ARTIST_TAG = "artist";

export type ArtistRecord = {
  slug: string;
  nameEn: string;
  nameNe: string | null;
  bioEn: string | null;
  bioNe: string | null;
  statementEn: string | null;
  statementNe: string | null;
  photoUrl: string | null;
  exhibitions: {
    id: string;
    titleEn: string;
    titleNe: string | null;
    venue: string | null;
    year: number | null;
  }[];
};

export async function getArtist(): Promise<ArtistRecord | null> {
  "use cache";
  cacheTag(ARTIST_TAG);
  cacheLife("hours");

  await connectDb();
  // The LEAD artist, not an arbitrary one. The roster is ordered by
  // `position` and the lowest leads — that is what the home page
  // introduces and what /press speaks for. Before the gallery could
  // represent more than one painter this was `findOne()`, which meant
  // "whichever the database returned first".
  const doc: any = await Artist.findOne().sort({ position: 1, nameEn: 1 }).lean();
  if (!doc) return null;

  return {
    slug: doc.slug,
    nameEn: doc.nameEn,
    nameNe: doc.nameNe ?? null,
    bioEn: doc.bioEn ?? null,
    bioNe: doc.bioNe ?? null,
    statementEn: doc.statementEn ?? null,
    statementNe: doc.statementNe ?? null,
    photoUrl: doc.photoUrl ?? null,
    exhibitions: (doc.exhibitions ?? [])
      .map((e: any) => ({
        id: String(e._id),
        titleEn: e.titleEn,
        titleNe: e.titleNe ?? null,
        venue: e.venue ?? null,
        year: e.startsAt ? new Date(e.startsAt).getFullYear() : null,
      }))
      .sort((a: any, b: any) => (b.year ?? 0) - (a.year ?? 0)),
  };
}
