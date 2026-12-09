"use server";

import { revalidatePath, updateTag } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDb, Artist, Artwork, AuditLog } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { slugify } from "@/lib/artworks/schema";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import { MAX_UPLOAD_BYTES, processUpload } from "@/lib/media/process";
import { derivativeKeyFromUrl, getStorage } from "@/lib/media/storage";
import { ARTIST_TAG } from "./queries";

/**
 * Managing the artists.
 *
 * The gallery opened representing one painter, and the code assumed exactly
 * one everywhere: `getArtist()` took no argument and `createArtworkAction`
 * attributed every new work to `Artist.findOne()` — whichever the database
 * happened to return first. The schema never required that; `artwork.artist`
 * has always been a ref with an index on it.
 *
 * These actions take an artist id. Roster order is `position`, lowest first,
 * and that is also what decides which artist the home page introduces.
 *
 * EDITOR is the bar. A biography is editorial work, and the gallery should
 * not need an administrator to fix a typo in it.
 */

export type ArtistActionState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

const detailsSchema = z.object({
  nameEn: z.string().trim().min(1, "A name is required").max(120),
  nameNe: z.string().trim().max(160).default(""),
  bioEn: z.string().trim().max(6000).default(""),
  bioNe: z.string().trim().max(8000).default(""),
  statementEn: z.string().trim().max(4000).default(""),
  statementNe: z.string().trim().max(6000).default(""),
});

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}

function isValidId(value: string): boolean {
  return Types.ObjectId.isValid(value);
}

/**
 * An artist appears on three public pages, in the header and on every
 * artwork card, so the whole site drops rather than one path. Cheap: it
 * happens when an editor saves.
 */
function revalidateArtists() {
  updateTag(ARTIST_TAG);
  updateTag(ARTWORKS_TAG);
  revalidatePath("/", "layout");
  revalidatePath("/admin/artists");
}

/**
 * A slug that no other artist is using.
 *
 * Two painters called Bishnu is not far-fetched in one gallery, and the
 * field is unique — without this the second one fails on save with a
 * duplicate-key error that means nothing to an editor.
 */
async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  const root = slugify(base) || "artist";
  for (let n = 0; n < 50; n += 1) {
    const candidate = n === 0 ? root : `${root}-${n + 1}`;
    const clash = await Artist.findOne({ slug: candidate }).select("_id").lean();
    if (!clash || (exceptId && String((clash as { _id: unknown })._id) === exceptId)) {
      return candidate;
    }
  }
  return `${root}-${Date.now()}`;
}

export async function createArtistAction(
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");

  const parsed = detailsSchema.safeParse({
    nameEn: formData.get("nameEn"),
    nameNe: formData.get("nameNe") ?? "",
    bioEn: formData.get("bioEn") ?? "",
    bioNe: formData.get("bioNe") ?? "",
    statementEn: formData.get("statementEn") ?? "",
    statementNe: formData.get("statementNe") ?? "",
  });

  if (!parsed.success) {
    return { error: "That artist could not be added.", fieldErrors: fieldErrors(parsed.error) };
  }

  await connectDb();
  const v = parsed.data;

  // Added to the end of the roster, so adding an artist never changes which
  // one the home page is introducing.
  const last = await Artist.findOne({}).sort({ position: -1 }).select("position").lean();
  const position = ((last as { position?: number } | null)?.position ?? -1) + 1;

  const created = await Artist.create({
    slug: await uniqueSlug(v.nameEn),
    nameEn: v.nameEn,
    nameNe: v.nameNe || undefined,
    bioEn: v.bioEn || undefined,
    bioNe: v.bioNe || undefined,
    statementEn: v.statementEn || undefined,
    statementNe: v.statementNe || undefined,
    position,
    exhibitions: [],
  });

  await AuditLog.create({
    actor: actor.id,
    action: "artist.create",
    entityType: "Artist",
    entityId: String(created._id),
    after: v,
  });

  revalidateArtists();
  return { ok: `${v.nameEn} added.` };
}

export async function saveArtistAction(
  artistId: string,
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (!isValidId(artistId)) return { error: "That artist no longer exists." };

  const parsed = detailsSchema.safeParse({
    nameEn: formData.get("nameEn"),
    nameNe: formData.get("nameNe") ?? "",
    bioEn: formData.get("bioEn") ?? "",
    bioNe: formData.get("bioNe") ?? "",
    statementEn: formData.get("statementEn") ?? "",
    statementNe: formData.get("statementNe") ?? "",
  });

  if (!parsed.success) {
    return { error: "Some of that could not be saved.", fieldErrors: fieldErrors(parsed.error) };
  }

  await connectDb();
  const artist = await Artist.findById(artistId);
  if (!artist) return { error: "That artist no longer exists." };

  const before = { ...artist.toObject() };
  const v = parsed.data;

  artist.set("nameEn", v.nameEn);
  artist.set("nameNe", v.nameNe || null);
  artist.set("bioEn", v.bioEn || null);
  artist.set("bioNe", v.bioNe || null);
  artist.set("statementEn", v.statementEn || null);
  artist.set("statementNe", v.statementNe || null);

  // The slug is set once and then left alone: it is in the public URL behind
  // every artwork's artist link, and rewriting it on a rename would break
  // whatever has already been shared.
  if (!artist.get("slug")) artist.set("slug", await uniqueSlug(v.nameEn, artistId));

  await artist.save();

  await AuditLog.create({
    actor: actor.id,
    action: "artist.update",
    entityType: "Artist",
    entityId: artistId,
    before,
    after: v,
  });

  revalidateArtists();
  return { ok: "Saved." };
}

/**
 * Removing an artist.
 *
 * Refused while any artwork still names them. `artwork.artist` is required,
 * so deleting one out from under its work would leave rows that cannot be
 * loaded or saved — the catalogue would break rather than the artist simply
 * disappearing. The editor is told how many works to reattribute first.
 */
export async function deleteArtistAction(
  artistId: string,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (!isValidId(artistId)) return { error: "That artist no longer exists." };

  await connectDb();
  const artist = await Artist.findById(artistId);
  if (!artist) return { error: "That artist no longer exists." };

  const count = await Artwork.countDocuments({ artist: artistId, deletedAt: null });
  if (count > 0) {
    return {
      error: `${artist.get("nameEn")} still has ${count} ${
        count === 1 ? "artwork" : "artworks"
      }. Reattribute them to another artist first.`,
    };
  }

  const remaining = await Artist.countDocuments({});
  if (remaining <= 1) {
    return { error: "The gallery needs at least one artist." };
  }

  const photoUrl = artist.get("photoUrl") as string | null;
  const before = { ...artist.toObject() };
  await artist.deleteOne();

  if (photoUrl) {
    const key = derivativeKeyFromUrl(photoUrl);
    if (key) await getStorage().removeDerivative(key);
  }

  await AuditLog.create({
    actor: actor.id,
    action: "artist.delete",
    entityType: "Artist",
    entityId: artistId,
    before,
  });

  revalidateArtists();
  return { ok: "Artist removed." };
}

/** The roster order, as a list of ids. Lowest position leads the home page. */
export async function reorderArtistsAction(
  ids: string[],
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (ids.some((id) => !isValidId(id))) return { error: "That order is not valid." };

  await connectDb();
  await Promise.all(
    ids.map((id, index) =>
      Artist.updateOne({ _id: id }, { $set: { position: index } }),
    ),
  );

  await AuditLog.create({
    actor: actor.id,
    action: "artist.reorder",
    entityType: "Artist",
    entityId: "roster",
    after: { order: ids },
  });

  revalidateArtists();
  return { ok: "Order saved." };
}

export async function uploadArtistPhotoAction(
  artistId: string,
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (!isValidId(artistId)) return { error: "That artist no longer exists." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a photograph to upload." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      error: `That file is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`,
    };
  }

  // Through the same pipeline as artwork photography, so the portrait is
  // resized, stripped of EXIF and served in modern formats like everything
  // else — a portrait straight off a phone is a 6MB image on the home page.
  const processed = await processUpload(
    Buffer.from(await file.arrayBuffer()),
    file.type,
  );
  if (!processed.ok) return { error: processed.error };

  const storage = getStorage();
  const written: string[] = [];
  let url = "";

  try {
    for (const rendition of processed.image.renditions) {
      const stored = await storage.putDerivative(
        rendition.key,
        rendition.data,
        rendition.contentType,
      );
      written.push(rendition.key);
      if (rendition.key === `${processed.image.id}.webp`) url = stored.url;
    }
    await storage.putMaster(processed.image.master.key, processed.image.master.data);
  } catch (error) {
    for (const key of written) await storage.removeDerivative(key);
    console.error("[artist] portrait upload failed", error);
    return { error: "That photograph could not be stored. Please try again." };
  }

  await connectDb();
  const artist = await Artist.findById(artistId);
  if (!artist) return { error: "That artist no longer exists." };

  const previous = artist.get("photoUrl") as string | null;
  artist.set("photoUrl", url);
  await artist.save();

  // Only once the record points at the new file.
  if (previous) {
    const key = derivativeKeyFromUrl(previous);
    if (key) await storage.removeDerivative(key);
  }

  await AuditLog.create({
    actor: actor.id,
    action: "artist.photo.upload",
    entityType: "Artist",
    entityId: artistId,
    before: { photoUrl: previous },
    after: { photoUrl: url },
  });

  revalidateArtists();
  return { ok: "Portrait updated." };
}

export async function removeArtistPhotoAction(
  artistId: string,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (!isValidId(artistId)) return { error: "That artist no longer exists." };

  await connectDb();
  const artist = await Artist.findById(artistId);
  if (!artist) return { error: "That artist no longer exists." };

  const previous = artist.get("photoUrl") as string | null;
  if (!previous) return { ok: "There was no portrait to remove." };

  artist.set("photoUrl", null);
  await artist.save();

  const key = derivativeKeyFromUrl(previous);
  if (key) await getStorage().removeDerivative(key);

  await AuditLog.create({
    actor: actor.id,
    action: "artist.photo.remove",
    entityType: "Artist",
    entityId: artistId,
    before: { photoUrl: previous },
    after: { photoUrl: null },
  });

  revalidateArtists();
  return { ok: "Portrait removed." };
}

const exhibitionSchema = z.object({
  titleEn: z.string().trim().min(1, "A title is required").max(200),
  titleNe: z.string().trim().max(240).default(""),
  venue: z.string().trim().max(200).default(""),
  startsAt: z.string().trim().default(""),
  endsAt: z.string().trim().default(""),
});

/** A date input gives "" or `yyyy-mm-dd`; anything else is not a date. */
function toDate(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function addExhibitionAction(
  artistId: string,
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (!isValidId(artistId)) return { error: "That artist no longer exists." };

  const parsed = exhibitionSchema.safeParse({
    titleEn: formData.get("titleEn"),
    titleNe: formData.get("titleNe") ?? "",
    venue: formData.get("venue") ?? "",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
  });

  if (!parsed.success) {
    return { error: "That exhibition could not be added.", fieldErrors: fieldErrors(parsed.error) };
  }

  await connectDb();
  const artist = await Artist.findById(artistId);
  if (!artist) return { error: "That artist no longer exists." };

  const v = parsed.data;
  artist.get("exhibitions").push({
    titleEn: v.titleEn,
    titleNe: v.titleNe || undefined,
    venue: v.venue || undefined,
    startsAt: toDate(v.startsAt) ?? undefined,
    endsAt: toDate(v.endsAt) ?? undefined,
  });
  await artist.save();

  await AuditLog.create({
    actor: actor.id,
    action: "artist.exhibition.add",
    entityType: "Artist",
    entityId: artistId,
    after: v,
  });

  revalidateArtists();
  return { ok: "Exhibition added." };
}

export async function removeExhibitionAction(
  artistId: string,
  exhibitionId: string,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");
  if (!isValidId(artistId)) return { error: "That artist no longer exists." };

  await connectDb();
  const artist = await Artist.findById(artistId);
  if (!artist) return { error: "That artist no longer exists." };

  const list = artist.get("exhibitions");
  const index = list.findIndex(
    (e: { _id: unknown }) => String(e._id) === exhibitionId,
  );
  if (index < 0) return { error: "That exhibition has already been removed." };

  const [removed] = list.splice(index, 1);
  await artist.save();

  await AuditLog.create({
    actor: actor.id,
    action: "artist.exhibition.remove",
    entityType: "Artist",
    entityId: artistId,
    before: removed,
  });

  revalidateArtists();
  return { ok: "Exhibition removed." };
}
