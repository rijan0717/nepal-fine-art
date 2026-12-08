import "server-only";
import { connectDb, Artwork, Badge } from "@/lib/db";
import type { BadgeTone } from "@/lib/badges/tones";

/** Reading badges, for the admin and for the artwork form's picker. */

export type AdminBadge = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  tone: BadgeTone;
  position: number;
  published: boolean;
  /** How many pieces wear it — so deleting one states the consequence. */
  artworkCount: number;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Every badge, with a count of the pieces using it.
 *
 * Uncached: an editor who renames a badge and sees the old name is an
 * editor who renames it again. The counts come from one grouped query
 * rather than one per badge, which would be a request per row.
 */
export async function listBadgesForAdmin(): Promise<AdminBadge[]> {
  await connectDb();

  const [docs, counts] = await Promise.all([
    Badge.find({}).sort({ position: 1, createdAt: 1 }).lean(),
    Artwork.aggregate<{ _id: unknown; count: number }>([
      { $match: { deletedAt: null } },
      { $unwind: "$badges" },
      { $group: { _id: "$badges", count: { $sum: 1 } } },
    ]),
  ]);

  const countById = new Map(counts.map((c) => [String(c._id), c.count]));

  return docs.map((doc: any) => ({
    id: String(doc._id),
    nameEn: doc.nameEn,
    nameNe: doc.nameNe ?? null,
    tone: (doc.tone ?? "accent") as BadgeTone,
    position: doc.position ?? 0,
    published: doc.published !== false,
    artworkCount: countById.get(String(doc._id)) ?? 0,
  }));
}

/** The published badges an editor may put on a piece. */
export async function listBadgeOptions(): Promise<
  { id: string; nameEn: string; tone: BadgeTone }[]
> {
  await connectDb();
  const docs = await Badge.find({ published: { $ne: false } })
    .select("nameEn tone position")
    .sort({ position: 1, createdAt: 1 })
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    nameEn: doc.nameEn,
    tone: (doc.tone ?? "accent") as BadgeTone,
  }));
}
