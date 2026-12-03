"use server";

import { revalidatePath, updateTag } from "next/cache";
import { Types } from "mongoose";
import { connectDb, Artwork, AuditLog } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import { MAX_UPLOAD_BYTES, processUpload } from "./process";
import { getStorage } from "./storage";

/**
 * Uploading, reordering and removing artwork photographs.
 *
 * Editor and above. Every action re-checks the role itself rather than
 * trusting the admin layout to have done it — a server action is a public
 * HTTP endpoint, and the layout that rendered the form is not in the
 * request path when it is called.
 */

export type MediaState = { ok?: boolean; error?: string };

function isValidId(value: string): boolean {
  return Types.ObjectId.isValid(value);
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

  // Checked before the bytes are read into memory, so an oversized upload
  // is refused rather than buffered.
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      error: `That file is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`,
    };
  }

  await connectDb();
  const artwork = await Artwork.findOne({ _id: artworkId, deletedAt: null });
  if (!artwork) return { error: "That artwork no longer exists." };

  const buffer = Buffer.from(await file.arrayBuffer());
  const processed = await processUpload(buffer, file.type);
  if (!processed.ok) return { error: processed.error };

  const { image } = processed;
  const storage = getStorage();

  // Write the derivatives first and the database row last. The reverse
  // order would leave an artwork pointing at files that do not exist if a
  // write failed; this way the worst case is an orphaned file on disk,
  // which is litter rather than a broken page.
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
    console.error("[media] upload failed", error);
    return { error: "That image could not be stored. Please try again." };
  }

  const alt = (formData.get("altEn") as string | null)?.trim() || null;

  // The JPEG is the stored src because every browser can read it. Next's
  // image optimiser re-encodes per request anyway, so the AVIF and WebP
  // renditions are there for a CDN that serves the files directly.
  artwork.images.push({
    mediaId: image.id,
    url: urlByKey.get(`${image.id}.jpg`) ?? "",
    thumbUrl: urlByKey.get(`${image.id}-thumb.jpg`),
    width: image.width,
    height: image.height,
    // Detected on upload; the editor can move it afterwards.
    focalX: image.focalX,
    focalY: image.focalY,
    blurDataUrl: image.blurDataUrl,
    altEn: alt,
    altNe: null,
    position: artwork.images.length,
  });

  await artwork.save();

  await AuditLog.create({
    actor: user.id,
    action: "artwork.image.upload",
    entityType: "Artwork",
    entityId: artworkId,
    after: { mediaId: image.id, width: image.width, height: image.height },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

/**
 * Removes one photograph.
 *
 * The derivatives are deleted; the master is NOT. A photograph removed by
 * accident is recoverable from the master, and masters are not served to
 * anyone, so keeping them costs only disk.
 */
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
  // Positions must stay contiguous, or a later reorder works from gaps.
  artwork.images.forEach((img, i) => {
    img.position = i;
  });
  await artwork.save();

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

  await AuditLog.create({
    actor: user.id,
    action: "artwork.image.remove",
    entityType: "Artwork",
    entityId: artworkId,
    before: { mediaId },
  });

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

/**
 * Moves a photograph up or down the order.
 *
 * The first image is the one the gallery grid, the cart and Open Graph all
 * use, so "make this the main photograph" is a real editorial need rather
 * than a nicety.
 */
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

  updateTag(ARTWORKS_TAG);
  revalidatePath(`/admin/artworks/${artworkId}`);
  return { ok: true };
}

/**
 * Moves the crop focus.
 *
 * The site shows one photograph at several aspect ratios, and a centre
 * crop cuts the top off a portrait or halves a horizon. This is where an
 * editor says "keep this bit" — the numbers become `object-position`
 * wherever the image is cropped.
 *
 * The automatic guess from upload is a heuristic and is wrong often
 * enough on artwork to need overriding, which is the whole reason this
 * exists rather than trusting the detector.
 */
export async function setArtworkImageFocusAction(
  artworkId: string,
  mediaId: string,
  focalX: number,
  focalY: number,
): Promise<MediaState> {
  await requireRole("EDITOR");

  if (!isValidId(artworkId)) return { error: "That artwork no longer exists." };

  // Clamped rather than rejected: the value comes from a click on an
  // image, and a rounding error at the very edge is not worth an error
  // message to a human.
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

/** Alt text, in either language. Required for WCAG 2.2 AA and genuinely
 *  useful here — a description of a painting is worth reading. */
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
