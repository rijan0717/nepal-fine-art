"use server";

import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { revalidatePath, updateTag } from "next/cache";
import { Types } from "mongoose";
import sharp from "sharp";
import { connectDb, Artwork, AuditLog, MediaAsset } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import { MAX_UPLOAD_BYTES, processUpload, type ProcessedImage } from "./process";
import { ACCEPTED_AUDIO_TYPES, MAX_AUDIO_UPLOAD_BYTES } from "./constants";
import {
  computeCenteredAspectCrop,
  orientationToRatio,
  type NormalizedCrop,
} from "./crop";
import { derivativeKeyFromUrl, getStorage } from "./storage";

export type MediaState = { ok?: boolean; error?: string };

function isValidId(value: string): boolean {
  return Types.ObjectId.isValid(value);
}

async function storeAndRecordAsset(
  image: ProcessedImage,
  actorId: string,
  meta: {
    altEn?: string | null;
    altNe?: string | null;
    sourceMediaId?: string | null;
  } = {},
): Promise<{ url: string; thumbUrl: string | null }> {
  const storage = getStorage();
  const written: string[] = [];
  const urlByKey = new Map<string, string>();

  try {
    for (const rendition of image.renditions) {
      const stored = await storage.putDerivative(
        rendition.key,
        rendition.data,
        rendition.contentType,
      );
      written.push(rendition.key);
      urlByKey.set(rendition.key, stored.url);
    }

    await storage.putMaster(image.master.key, image.master.data);
  } catch (error) {
    for (const key of written) await storage.removeDerivative(key);
    throw error;
  }

  const url =
    urlByKey.get(`${image.id}.webp`) ?? urlByKey.get(`${image.id}.jpg`) ?? "";
  const thumbUrl =
    urlByKey.get(`${image.id}-thumb.webp`) ??
    urlByKey.get(`${image.id}-thumb.jpg`) ??
    null;

  await MediaAsset.create({
    mediaId: image.id,
    url,
    thumbUrl,
    blurDataUrl: image.blurDataUrl,
    width: image.width,
    height: image.height,
    bytes: image.bytes,
    altEn: meta.altEn ?? undefined,
    altNe: meta.altNe ?? undefined,
    focalX: image.focalX,
    focalY: image.focalY,
    palette: image.palette,
    sourceMediaId: meta.sourceMediaId ?? null,
    createdBy: actorId,
  });

  return { url, thumbUrl };
}

/**
 * Keeps an artwork's colour families in step with its first photograph.
 *
 * The first image is the one that represents the piece everywhere else — the
 * grid, the cart, link previews — so it is the one the colour filter should
 * answer for. Reordering the photographs therefore changes the palette, which
 * is why this runs after a move and a removal as well as an upload.
 *
 * Reads the families off the stored asset rather than re-analysing: the work
 * was already done at upload time, and an asset re-attached to another piece
 * brings its palette with it.
 */
async function syncArtworkPalette(artworkId: string): Promise<void> {
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null })
    .select("images palette")
    .lean<{ images?: { mediaId?: string; position?: number }[] } | null>();
  if (!artwork) return;

  const images = [...(artwork.images ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );
  const first = images[0]?.mediaId;

  // No photograph means no colour. Clearing rather than leaving the old
  // palette keeps a piece out of a filter it no longer belongs in.
  if (!first) {
    await Artwork.updateOne({ _id: artworkId }, { $set: { palette: [] } });
    return;
  }

  const asset = await MediaAsset.findOne({ mediaId: first })
    .select("palette")
    .lean<{ palette?: string[] } | null>();

  await Artwork.updateOne(
    { _id: artworkId },
    { $set: { palette: asset?.palette ?? [] } },
  );
}

async function maybeAspectCrop(
  buffer: Buffer,
  cropOrientation: FormDataEntryValue | null,
): Promise<NormalizedCrop | undefined> {
  const ratio = orientationToRatio(
    typeof cropOrientation === "string" ? cropOrientation : null,
  );
  if (!ratio) return undefined;

  const oriented = await sharp(buffer).rotate().metadata();
  if (!oriented.width || !oriented.height) return undefined;
  return computeCenteredAspectCrop(oriented.width, oriented.height, ratio);
}

export async function uploadArtworkImageAction(
  artworkId: string,
  _prev: MediaState,
  formData: FormData,
): Promise<MediaState> {
  const user = await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an image to upload." };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      error: `That file is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`,
    };
  }

  await connectDb();
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  const buffer = Buffer.from(await file.arrayBuffer());
  const crop = await maybeAspectCrop(buffer, formData.get("cropOrientation"));
  const processed = await processUpload(buffer, file.type, { crop });
  if (!processed.ok) return { error: processed.error };

  const { image } = processed;
  const alt = (formData.get("altEn") as string | null)?.trim() || null;

  let stored: { url: string; thumbUrl: string | null };
  try {
    stored = await storeAndRecordAsset(image, user.id, { altEn: alt });
  } catch (error) {
    console.error("[media] upload failed", error);
    return { error: "That image could not be stored. Please try again." };
  }

  artwork.images.push({
    mediaId: image.id,
    url: stored.url,
    thumbUrl: stored.thumbUrl,
    width: image.width,
    height: image.height,
    focalX: image.focalX,
    focalY: image.focalY,
    blurDataUrl: image.blurDataUrl,
    altEn: alt,
    altNe: null,
    position: artwork.images.length,
  });

  await artwork.save();
  await syncArtworkPalette(artworkId);

  await AuditLog.create({
    actor: user.id,
    action: "artwork.image.upload",
    entityType: "Artwork",
    entityId: artworkId,
    after: {
      mediaId: image.id,
      width: image.width,
      height: image.height,
      bytes: image.bytes,
    },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  revalidatePath("/admin/media");
  return { ok: true };
}

/**
 * WordPress-style Media Library multi-file upload with automatic compression
 * and optional portrait/landscape/square aspect cropping.
 */
export async function uploadMediaLibraryAction(
  _prev: MediaState,
  formData: FormData,
): Promise<MediaState> {
  const user = await requireRole("EDITOR");

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) {
    return { error: "Choose at least one image to upload." };
  }

  await connectDb();
  const cropOrientation = formData.get("cropOrientation");
  const alt = (formData.get("altEn") as string | null)?.trim() || null;

  for (const file of files) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return {
        error: `${file.name} is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`,
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const crop = await maybeAspectCrop(buffer, cropOrientation);
    const processed = await processUpload(buffer, file.type, { crop });
    if (!processed.ok) return { error: `${file.name}: ${processed.error}` };

    try {
      await storeAndRecordAsset(processed.image, user.id, { altEn: alt });
    } catch (error) {
      console.error("[media] library upload failed", error);
      return { error: "Could not store uploaded media. Please try again." };
    }
  }

  revalidatePath("/admin/media");
  return { ok: true };
}

function formatToMime(format: string | undefined): string {
  switch (format) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "avif":
      return "image/avif";
    case "tiff":
      return "image/tiff";
    default:
      return "image/jpeg";
  }
}

/** Reads an existing media file safely from `.media-masters` or `public/`. */
async function loadSourceImageBuffer(
  sourceMediaId: string,
  sourceUrl: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  const masterDir = resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.MEDIA_MASTER_DIR ?? ".media-masters",
  );
  if (/^[a-zA-Z0-9_-]+$/.test(sourceMediaId)) {
    const masterPath = resolve(masterDir, `${sourceMediaId}.original`);
    if (masterPath.startsWith(masterDir + sep)) {
      try {
        const buf = await readFile(masterPath);
        const meta = await sharp(buf).metadata();
        return { buffer: buf, mime: formatToMime(meta.format) };
      } catch {
        // Fall through to reading public derivative when master is absent.
      }
    }
  }

  const publicRoot = resolve(/*turbopackIgnore: true*/ process.cwd(), "public");
  const rel = sourceUrl.replace(/^\/+/, "");
  const fullPath = resolve(/*turbopackIgnore: true*/ publicRoot, rel);
  if (!fullPath.startsWith(publicRoot + sep)) return null;

  try {
    const buf = await readFile(fullPath);
    const meta = await sharp(buf).metadata();
    return { buffer: buf, mime: formatToMime(meta.format) };
  } catch {
    return null;
  }
}

/**
 * Crops an existing image from the Media Library, compresses the result as WebP,
 * saves it as a new MediaAsset, and optionally attaches it to an artwork.
 */
export async function cropMediaAssetAction(input: {
  sourceMediaId: string;
  sourceUrl: string;
  crop: NormalizedCrop;
  altEn?: string | null;
  altNe?: string | null;
  attachArtworkId?: string;
  makeMain?: boolean;
}): Promise<{ ok: true; mediaId: string; url: string } | { ok: false; error: string }> {
  const user = await requireRole("EDITOR");

  const loaded = await loadSourceImageBuffer(
    input.sourceMediaId,
    input.sourceUrl,
  );
  if (!loaded) {
    return { ok: false, error: "Could not read the source image file." };
  }

  const processed = await processUpload(loaded.buffer, loaded.mime, {
    crop: input.crop,
  });
  if (!processed.ok) return { ok: false, error: processed.error };

  const { image } = processed;
  await connectDb();

  let stored: { url: string; thumbUrl: string | null };
  try {
    stored = await storeAndRecordAsset(image, user.id, {
      altEn: input.altEn?.trim() || null,
      altNe: input.altNe?.trim() || null,
      sourceMediaId: input.sourceMediaId,
    });
  } catch (error) {
    console.error("[media] crop save failed", error);
    return { ok: false, error: "Failed to save cropped image." };
  }

  if (input.attachArtworkId && isValidId(input.attachArtworkId)) {
    const artwork = await Artwork.findOne({
      _id: input.attachArtworkId,
      deletedAt: null,
    });
    if (artwork) {
      const entry = {
        mediaId: image.id,
        url: stored.url,
        thumbUrl: stored.thumbUrl,
        width: image.width,
        height: image.height,
        focalX: image.focalX,
        focalY: image.focalY,
        blurDataUrl: image.blurDataUrl,
        altEn: input.altEn?.trim() || null,
        altNe: input.altNe?.trim() || null,
        position: 0,
      };
      if (input.makeMain) {
        artwork.images.unshift(entry);
      } else {
        artwork.images.push(entry);
      }
      artwork.images.forEach((img, idx) => {
        img.position = idx;
      });
      await artwork.save();
      revalidatePath(`/admin/artworks/${input.attachArtworkId}`);
    }
  }

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/media");
  return { ok: true, mediaId: image.id, url: stored.url };
}

/**
 * Attaches an existing Media Library (or artwork) image onto an artwork.
 */
export async function attachMediaToArtworkAction(
  artworkId: string,
  mediaId: string,
  makeMain = false,
): Promise<MediaState> {
  const user = await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "Invalid artwork." };
  await connectDb();

  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  let source: {
    mediaId: string;
    url: string;
    thumbUrl: string | null;
    blurDataUrl: string | null;
    width: number | null;
    height: number | null;
    focalX: number;
    focalY: number;
    altEn: string | null;
    altNe: string | null;
  } | null = null;

  const asset = await MediaAsset.findOne({ mediaId }).lean();
  if (asset) {
    source = {
      mediaId: asset.mediaId,
      url: asset.url,
      thumbUrl: asset.thumbUrl ?? null,
      blurDataUrl: asset.blurDataUrl ?? null,
      width: asset.width ?? null,
      height: asset.height ?? null,
      focalX: asset.focalX ?? 0.5,
      focalY: asset.focalY ?? 0.5,
      altEn: asset.altEn ?? null,
      altNe: asset.altNe ?? null,
    };
  } else {
    const donor = await Artwork.findOne({ "images.mediaId": mediaId })
      .select("images")
      .lean();
    const found = donor?.images.find((i) => i.mediaId === mediaId);
    if (found) {
      source = {
        mediaId: found.mediaId ?? mediaId,
        url: found.url,
        thumbUrl: found.thumbUrl ?? null,
        blurDataUrl: found.blurDataUrl ?? null,
        width: found.width ?? null,
        height: found.height ?? null,
        focalX: found.focalX ?? 0.5,
        focalY: found.focalY ?? 0.5,
        altEn: found.altEn ?? null,
        altNe: found.altNe ?? null,
      };
    }
  }

  if (!source) return { error: "Selected media item could not be found." };

  const existingIdx = artwork.images.findIndex(
    (i) => i.mediaId === source!.mediaId,
  );
  if (existingIdx !== -1) {
    if (makeMain && existingIdx > 0) {
      const [moved] = artwork.images.splice(existingIdx, 1);
      artwork.images.unshift(moved);
    }
  } else {
    const entry = { ...source, position: 0 };
    if (makeMain) {
      artwork.images.unshift(entry);
    } else {
      artwork.images.push(entry);
    }
  }

  artwork.images.forEach((img, idx) => {
    img.position = idx;
  });
  await artwork.save();
  await syncArtworkPalette(artworkId);

  await AuditLog.create({
    actor: user.id,
    action: "artwork.image.attach",
    entityType: "Artwork",
    entityId: artworkId,
    after: { mediaId: source.mediaId, makeMain },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  revalidatePath("/admin/media");
  return { ok: true };
}

export async function deleteMediaAssetAction(
  mediaId: string,
): Promise<MediaState> {
  await requireRole("EDITOR");
  await connectDb();

  const inUse = await Artwork.countDocuments({
    deletedAt: null,
    "images.mediaId": mediaId,
  });
  if (inUse > 0) {
    return { error: "Remove this image from its artworks before deleting it." };
  }

  const deleted = await MediaAsset.findOneAndDelete({ mediaId }).lean();
  if (!deleted) return { error: "Media item already removed." };

  const storage = getStorage();
  for (const suffix of [
    ".avif",
    ".webp",
    ".jpg",
    "-thumb.avif",
    "-thumb.webp",
    "-thumb.jpg",
  ]) {
    await storage.removeDerivative(`${mediaId}${suffix}`);
  }

  revalidatePath("/admin/media");
  return { ok: true };
}

export async function removeArtworkImageAction(
  artworkId: string,
  mediaId: string,
): Promise<MediaState> {
  const user = await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };

  await connectDb();
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  const index = artwork.images.findIndex((i) => i.mediaId === mediaId);
  if (index === -1) return { error: "That image has already been removed." };

  artwork.images.splice(index, 1);
  artwork.images.forEach((img, i) => {
    img.position = i;
  });
  await artwork.save();
  await syncArtworkPalette(artworkId);

  // Only remove physical files if no other artwork or MediaAsset uses it.
  const [otherUsage, hasLibraryAsset] = await Promise.all([
    Artwork.countDocuments({
      _id: { $ne: artworkId },
      deletedAt: null,
      "images.mediaId": mediaId,
    }),
    MediaAsset.countDocuments({ mediaId }),
  ]);

  if (otherUsage === 0 && hasLibraryAsset === 0) {
    const storage = getStorage();
    for (const suffix of [
      ".avif",
      ".webp",
      ".jpg",
      "-thumb.avif",
      "-thumb.webp",
      "-thumb.jpg",
    ]) {
      await storage.removeDerivative(`${mediaId}${suffix}`);
    }
  }

  await AuditLog.create({
    actor: user.id,
    action: "artwork.image.remove",
    entityType: "Artwork",
    entityId: artworkId,
    before: { mediaId },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  revalidatePath("/admin/media");
  return { ok: true };
}

export async function moveArtworkImageAction(
  artworkId: string,
  mediaId: string,
  direction: "up" | "down",
): Promise<MediaState> {
  await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };

  await connectDb();
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  const from = artwork.images.findIndex((i) => i.mediaId === mediaId);
  if (from === -1) return { error: "That image has already been removed." };

  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= artwork.images.length) return { ok: true };

  const [moved] = artwork.images.splice(from, 1);
  artwork.images.splice(to, 0, moved);
  artwork.images.forEach((img, i) => {
    img.position = i;
  });

  await artwork.save();
  await syncArtworkPalette(artworkId);

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

export async function setArtworkImageFocusAction(
  artworkId: string,
  mediaId: string,
  focalX: number,
  focalY: number,
): Promise<MediaState> {
  await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };

  const clamp = (n: number) =>
    Number.isFinite(n) ? Math.min(1, Math.max(0, Number(n.toFixed(4)))) : 0.5;

  await connectDb();
  const result = await Artwork.updateOne(
    { _id: artworkId, "images.mediaId": mediaId },
    {
      $set: {
        "images.$.focalX": clamp(focalX),
        "images.$.focalY": clamp(focalY),
      },
    },
  );

  if (result.matchedCount === 0) {
    return { error: "That image has already been removed." };
  }

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

export async function setArtworkImageAltAction(
  artworkId: string,
  mediaId: string,
  altEn: string,
  altNe: string,
): Promise<MediaState> {
  await requireRole("TRANSLATOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };

  await connectDb();
  const result = await Artwork.updateOne(
    { _id: artworkId, "images.mediaId": mediaId },
    {
      $set: {
        "images.$.altEn": altEn.trim() || null,
        "images.$.altNe": altNe.trim() || null,
      },
    },
  );

  if (result.matchedCount === 0) {
    return { error: "That image has already been removed." };
  }

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

/* ---------------------------------------------------------------------- *
 * Audio narration
 *
 * A track per language, stored on the artwork itself rather than in the
 * media library: a narration belongs to one piece in one language, and it
 * is never reused the way a photograph is.
 *
 * The file is stored and served exactly as it arrives. There is no
 * transcoding step, which is why `ACCEPTED_AUDIO_TYPES` is narrow — the
 * alternative is a visitor whose browser plays nothing and a page with
 * nothing to say about it.
 * ---------------------------------------------------------------------- */

/** The extension per accepted type. Derived from the type rather than the
 *  uploaded filename, which is attacker-controlled and routinely wrong.
 *
 *  Typed off `ACCEPTED_AUDIO_TYPES`, so adding a format there without giving
 *  it an extension here fails the build rather than failing at upload. */
const AUDIO_EXTENSIONS: Record<(typeof ACCEPTED_AUDIO_TYPES)[number], string> = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/webm": "weba",
};

const AUDIO_FIELDS = {
  en: "audioNarrationEnUrl",
  ne: "audioNarrationNeUrl",
} as const;

type NarrationLocale = keyof typeof AUDIO_FIELDS;

function isNarrationLocale(value: string): value is NarrationLocale {
  return value === "en" || value === "ne";
}

/** Best effort. A narration file left behind is litter, not a bug, and it
 *  must never stop the record being updated. */
async function removeStoredAudio(url: string | null | undefined) {
  if (!url) return;
  const key = derivativeKeyFromUrl(url);
  if (!key) return;
  try {
    await getStorage().removeDerivative(key);
  } catch (error) {
    console.error("[media] could not remove old narration", error);
  }
}

export async function uploadArtworkAudioAction(
  artworkId: string,
  locale: string,
  _prev: MediaState,
  formData: FormData,
): Promise<MediaState> {
  const user = await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };
  if (!isNarrationLocale(locale)) return { error: "Unknown language." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an audio file to upload." };
  }

  if (file.size > MAX_AUDIO_UPLOAD_BYTES) {
    return {
      error: `That file is larger than ${Math.round(MAX_AUDIO_UPLOAD_BYTES / 1024 / 1024)}MB.`,
    };
  }

  const extension =
    AUDIO_EXTENSIONS[file.type as (typeof ACCEPTED_AUDIO_TYPES)[number]];
  if (!extension) {
    return {
      error:
        "That is not an audio format every browser can play. Upload MP3, M4A, OGG, WAV or WebM.",
    };
  }

  await connectDb();
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  const field = AUDIO_FIELDS[locale];
  const previous = artwork.get(field) as string | null | undefined;

  // Unguessable, like every other media key: a predictable one lets someone
  // walk the catalogue, including pieces that are not published yet.
  const key = `${randomBytes(9).toString("base64url")}.${extension}`;

  let stored;
  try {
    stored = await getStorage().putDerivative(
      key,
      Buffer.from(await file.arrayBuffer()),
      file.type,
    );
  } catch (error) {
    console.error("[media] narration upload failed", error);
    return { error: "That file could not be stored. Please try again." };
  }

  artwork.set(field, stored.url);
  await artwork.save();

  // Only once the record points at the new file, so a failure here leaves a
  // playable narration rather than a dead URL.
  await removeStoredAudio(previous);

  await AuditLog.create({
    actor: user.id,
    action: "artwork.audio.upload",
    entityType: "Artwork",
    entityId: artworkId,
    before: { [field]: previous ?? null },
    after: { [field]: stored.url, bytes: file.size, type: file.type },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

export async function removeArtworkAudioAction(
  artworkId: string,
  locale: string,
): Promise<MediaState> {
  const user = await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };
  if (!isNarrationLocale(locale)) return { error: "Unknown language." };

  await connectDb();
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  const field = AUDIO_FIELDS[locale];
  const previous = artwork.get(field) as string | null | undefined;
  if (!previous) return { ok: true };

  artwork.set(field, null);
  await artwork.save();
  await removeStoredAudio(previous);

  await AuditLog.create({
    actor: user.id,
    action: "artwork.audio.remove",
    entityType: "Artwork",
    entityId: artworkId,
    before: { [field]: previous },
    after: { [field]: null },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}
