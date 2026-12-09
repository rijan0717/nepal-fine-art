"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb, Artist, AuditLog } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { slugify } from "@/lib/artworks/schema";
import { MAX_UPLOAD_BYTES, processUpload } from "@/lib/media/process";
import { derivativeKeyFromUrl, getStorage } from "@/lib/media/storage";
import { ARTIST_TAG } from "./queries";

/**
 * Editing the artist.
 *
 * The record carries the biography, the statement, the portrait and the
 * exhibition history, and it is read by `/artist`, `/press` and the home
 * page. Until now nothing wrote it: the only way to change the artist's own
 * biography was a mongosh prompt, which is why the home page has been
 * showing a grey box captioned "Portrait to come".
 *
 * EDITOR is the bar. A biography is editorial work, and the gallery should
 * not need an administrator to fix a typo in it.
 *
 * There is exactly ONE artist. This is a single-artist gallery — the whole
 * site is built around that, from `getArtist()` taking no argument to the
 * header saying one name — so these actions operate on the first record and
 * create it if it is missing, rather than pretending to manage a roster.
 */

export type ArtistActionState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

const artistSchema = z.object({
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

/**
 * The artist appears on three public pages and in the header, so the whole
 * site drops rather than one path. Cheap: it happens when an editor saves.
 */
function revalidateArtist() {
  updateTag(ARTIST_TAG);
  revalidatePath("/", "layout");
  revalidatePath("/admin/artist");
}

/** The one record, created on first save. */
async function loadOrCreate() {
  const existing = await Artist.findOne();
  if (existing) return existing;
  return new Artist({ slug: "", nameEn: "" });
}

export async function saveArtistAction(
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");

  const parsed = artistSchema.safeParse({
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
  const artist = await loadOrCreate();
  const before = artist.toObject ? { ...artist.toObject() } : null;

  const v = parsed.data;
  artist.set("nameEn", v.nameEn);
  artist.set("nameNe", v.nameNe || null);
  artist.set("bioEn", v.bioEn || null);
  artist.set("bioNe", v.bioNe || null);
  artist.set("statementEn", v.statementEn || null);
  artist.set("statementNe", v.statementNe || null);

  // The slug is derived once and then left alone: it is in the public URL of
  // every artwork's artist link, and renaming it on every save would break
  // whatever has already been shared.
  if (!artist.get("slug")) artist.set("slug", slugify(v.nameEn) || "artist");

  await artist.save();

  await AuditLog.create({
    actor: actor.id,
    action: "artist.update",
    entityType: "Artist",
    entityId: String(artist._id),
    before,
    after: v,
  });

  revalidateArtist();
  return { ok: "Saved." };
}

export async function uploadArtistPhotoAction(
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");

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
  const artist = await loadOrCreate();
  const previous = artist.get("photoUrl") as string | null;
  artist.set("photoUrl", url);
  if (!artist.get("nameEn")) artist.set("nameEn", "The artist");
  if (!artist.get("slug")) artist.set("slug", "artist");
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
    entityId: String(artist._id),
    before: { photoUrl: previous },
    after: { photoUrl: url },
  });

  revalidateArtist();
  return { ok: "Portrait updated." };
}

export async function removeArtistPhotoAction(): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");

  await connectDb();
  const artist = await Artist.findOne();
  if (!artist) return { error: "There is no artist record yet." };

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
    entityId: String(artist._id),
    before: { photoUrl: previous },
    after: { photoUrl: null },
  });

  revalidateArtist();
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
  _prev: ArtistActionState,
  formData: FormData,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");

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
  const artist = await loadOrCreate();
  if (!artist.get("nameEn")) artist.set("nameEn", "The artist");
  if (!artist.get("slug")) artist.set("slug", "artist");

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
    entityId: String(artist._id),
    after: v,
  });

  revalidateArtist();
  return { ok: "Exhibition added." };
}

export async function removeExhibitionAction(
  exhibitionId: string,
): Promise<ArtistActionState> {
  const actor = await requireRole("EDITOR");

  await connectDb();
  const artist = await Artist.findOne();
  if (!artist) return { error: "There is no artist record yet." };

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
    entityId: String(artist._id),
    before: removed,
  });

  revalidateArtist();
  return { ok: "Exhibition removed." };
}
