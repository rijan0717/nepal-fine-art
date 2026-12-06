import "server-only";
import { connectDb, Artwork, MediaAsset } from "@/lib/db";

export type MediaLibraryItem = {
  mediaId: string;
  url: string;
  thumbUrl: string | null;
  blurDataUrl: string | null;
  width: number | null;
  height: number | null;
  bytes: number;
  altEn: string | null;
  altNe: string | null;
  focalX: number;
  focalY: number;
  createdAt: string;
  usedBy: { id: string; title: string }[];
};

export type ArtworkTargetOption = {
  id: string;
  title: string;
  status: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Returns every image in `MediaAsset` merged with any existing `Artwork.images`
 * records (deduped by `mediaId`) so existing product photos appear in the
 * Media Library automatically.
 */
export async function listAdminMediaLibrary(): Promise<{
  items: MediaLibraryItem[];
  artworks: ArtworkTargetOption[];
}> {
  await connectDb();

  const [assets, artworks] = await Promise.all([
    MediaAsset.find().sort({ createdAt: -1 }).lean(),
    Artwork.find({ deletedAt: null })
      .select("titleEn status images updatedAt")
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  const byMediaId = new Map<string, MediaLibraryItem>();

  for (const a of assets as any[]) {
    byMediaId.set(a.mediaId, {
      mediaId: a.mediaId,
      url: a.url,
      thumbUrl: a.thumbUrl ?? null,
      blurDataUrl: a.blurDataUrl ?? null,
      width: a.width ?? null,
      height: a.height ?? null,
      bytes: a.bytes ?? 0,
      altEn: a.altEn ?? null,
      altNe: a.altNe ?? null,
      focalX: typeof a.focalX === "number" ? a.focalX : 0.5,
      focalY: typeof a.focalY === "number" ? a.focalY : 0.5,
      createdAt: new Date(a.createdAt ?? Date.now()).toISOString(),
      usedBy: [],
    });
  }

  const artworkOptions: ArtworkTargetOption[] = [];

  for (const art of artworks as any[]) {
    const artId = String(art._id);
    const artTitle = String(art.titleEn || "Untitled");
    artworkOptions.push({ id: artId, title: artTitle, status: art.status });

    for (const img of art.images ?? []) {
      const id = img.mediaId || img.url;
      if (!id) continue;

      const existing = byMediaId.get(id);
      if (existing) {
        if (!existing.usedBy.some((u) => u.id === artId)) {
          existing.usedBy.push({ id: artId, title: artTitle });
        }
      } else {
        byMediaId.set(id, {
          mediaId: id,
          url: img.url,
          thumbUrl: img.thumbUrl ?? null,
          blurDataUrl: img.blurDataUrl ?? null,
          width: img.width ?? null,
          height: img.height ?? null,
          bytes: 0,
          altEn: img.altEn ?? null,
          altNe: img.altNe ?? null,
          focalX: typeof img.focalX === "number" ? img.focalX : 0.5,
          focalY: typeof img.focalY === "number" ? img.focalY : 0.5,
          createdAt: new Date(art.updatedAt ?? Date.now()).toISOString(),
          usedBy: [{ id: artId, title: artTitle }],
        });
      }
    }
  }

  const items = Array.from(byMediaId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return { items, artworks: artworkOptions };
}
