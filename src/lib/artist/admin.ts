import "server-only";
import { connectDb, Artist } from "@/lib/db";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The artist record as the admin screen needs it.
 *
 * Separate from `getArtist()` in `queries.ts`, which is cached and shaped
 * for the public pages — it collapses an exhibition's dates down to a year
 * and sorts them for display. An editor has to see and change the actual
 * dates, so this returns them whole and uncached: an admin screen showing a
 * cached copy of what the editor just saved is the worst of both.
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
  id: string | null;
  slug: string;
  nameEn: string;
  nameNe: string;
  bioEn: string;
  bioNe: string;
  statementEn: string;
  statementNe: string;
  photoUrl: string | null;
  exhibitions: AdminExhibition[];
};

/** `yyyy-mm-dd` for a date input, or "" when there is no date. */
function dateInput(value: unknown): string {
  if (!value) return "";
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export async function getArtistForAdmin(): Promise<AdminArtist> {
  await connectDb();
  const doc: any = await Artist.findOne().lean();

  // A gallery with no artist record yet still gets a usable form; saving it
  // creates the record. The alternative is an empty screen telling an editor
  // to go and run a seed script.
  if (!doc) {
    return {
      id: null,
      slug: "",
      nameEn: "",
      nameNe: "",
      bioEn: "",
      bioNe: "",
      statementEn: "",
      statementNe: "",
      photoUrl: null,
      exhibitions: [],
    };
  }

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
