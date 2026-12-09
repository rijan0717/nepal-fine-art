import "server-only";
import { connectDb, Artist, Artwork } from "@/lib/db";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The artists, as the admin screens need them.
 *
 * Separate from `queries.ts`, which is cached and shaped for the public
 * pages — it collapses an exhibition's dates down to a year and sorts them
 * for display. An editor has to see and change the actual dates, so this
 * returns them whole and uncached: an admin screen showing a cached copy of
 * what the editor just saved is the worst of both.
 */
export type AdminExhibition = {
  id: string;
  titleEn: string;
  titleNe: string;
  venue: string;
  startsAt: string;
  endsAt: string;
};

export type AdminArtist = {
  id: string;
  slug: string;
  nameEn: string;
  nameNe: string;
  bioEn: string;
  bioNe: string;
  statementEn: string;
  statementNe: string;
  photoUrl: string | null;
  position: number;
  /** How many artworks name this artist. Governs whether it can be removed. */
  artworkCount: number;
  exhibitions: AdminExhibition[];
};

/** `yyyy-mm-dd` for a date input, or "" when there is no date. */
function dateInput(value: unknown): string {
  if (!value) return "";
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function toAdminArtist(doc: any, artworkCount: number): AdminArtist {
  return {
    id: String(doc._id),
    slug: doc.slug ?? "",
    nameEn: doc.nameEn ?? "",
    nameNe: doc.nameNe ?? "",
    bioEn: doc.bioEn ?? "",
    bioNe: doc.bioNe ?? "",
    statementEn: doc.statementEn ?? "",
    statementNe: doc.statementNe ?? "",
    photoUrl: doc.photoUrl ?? null,
    position: doc.position ?? 0,
    artworkCount,
    exhibitions: (doc.exhibitions ?? [])
      .map((e: any) => ({
        id: String(e._id),
        titleEn: e.titleEn ?? "",
        titleNe: e.titleNe ?? "",
        venue: e.venue ?? "",
        startsAt: dateInput(e.startsAt),
        endsAt: dateInput(e.endsAt),
      }))
      // Newest first, matching how the public page lists them.
      .sort((a: AdminExhibition, b: AdminExhibition) =>
        b.startsAt.localeCompare(a.startsAt),
      ),
  };
}

/**
 * Every artist, in roster order, each with the number of works naming them.
 *
 * The count is one aggregate rather than a query per artist: a roster of
 * twenty would otherwise be twenty-one round trips to render one screen.
 */
export async function listArtistsForAdmin(): Promise<AdminArtist[]> {
  await connectDb();

  const [docs, counts] = await Promise.all([
    Artist.find({}).sort({ position: 1, nameEn: 1 }).lean(),
    Artwork.aggregate<{ _id: unknown; count: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: "$artist", count: { $sum: 1 } } },
    ]),
  ]);

  const byArtist = new Map(counts.map((c) => [String(c._id), c.count]));
  return docs.map((doc: any) => toAdminArtist(doc, byArtist.get(String(doc._id)) ?? 0));
}

/**
 * The artists an artwork can be attributed to.
 *
 * Name and id only — the artwork form needs a list to choose from, not a
 * roster of biographies.
 */
export async function listArtistOptions(): Promise<
  { id: string; nameEn: string }[]
> {
  await connectDb();
  const docs = await Artist.find({})
    .select("nameEn position")
    .sort({ position: 1, nameEn: 1 })
    .lean();

  return docs.map((d: any) => ({ id: String(d._id), nameEn: d.nameEn ?? "" }));
}
