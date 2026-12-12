"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDb, Artist, Artwork, AuditLog } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { artworkSchema, deriveSizeBand, slugify } from "./schema";
import { ARTWORKS_TAG } from "./queries";

export type ArtworkFormState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

/** Writes an audit entry for every administrative change
 *  (proposal section 13). */
async function audit(
  actorId: string,
  action: string,
  entityId: string,
  before: unknown,
  after: unknown,
) {
  await AuditLog.create({
    actor: actorId,
    action,
    entityType: "Artwork",
    entityId,
    before: before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
    after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
  });
}

/** Ensures a slug is unique, appending -2, -3 … when it is not. */
async function uniqueSlug(
  base: string,
  field: "slugEn" | "slugNe",
  excludeId?: string,
): Promise<string> {
  let candidate = base || "artwork";
  let n = 1;
  for (;;) {
    const clash = await Artwork.findOne({
      [field]: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select("_id")
      .lean();
    if (!clash) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

function parse(formData: FormData) {
  return artworkSchema.safeParse({
    titleEn: formData.get("titleEn"),
    titleNe: formData.get("titleNe"),
    slugEn: formData.get("slugEn"),
    slugNe: formData.get("slugNe"),
    summaryEn: formData.get("summaryEn"),
    summaryNe: formData.get("summaryNe"),
    storyEn: formData.get("storyEn"),
    storyNe: formData.get("storyNe"),
    type: formData.get("type"),
    status: formData.get("status"),
    orientation: formData.get("orientation") || "AUTO",
    physicalLocation: formData.get("physicalLocation"),
    categoryId: formData.get("categoryId"),
    placeId: formData.get("placeId"),
    themeIds: formData.getAll("themeIds").map(String).filter(Boolean),
    mediumEn: formData.get("mediumEn"),
    mediumNe: formData.get("mediumNe"),
    widthCm: formData.get("widthCm"),
    heightCm: formData.get("heightCm"),
    year: formData.get("year"),
    priceNpr: formData.get("priceNpr"),
    compareAtNpr: formData.get("compareAtNpr"),
    artistId: formData.get("artistId") ?? "",
    badgeIds: formData.getAll("badgeIds").map(String).filter(Boolean),
    featured: formData.get("featured") === "on",
    featuredPosition: formData.get("featuredPosition") || undefined,
    quantity: formData.get("quantity"),
    seoTitleEn: formData.get("seoTitleEn"),
    seoTitleNe: formData.get("seoTitleNe"),
    seoDescEn: formData.get("seoDescEn"),
    seoDescNe: formData.get("seoDescNe"),
  });
}

export async function createArtworkAction(
  _prev: ArtworkFormState,
  formData: FormData,
): Promise<ArtworkFormState> {
  const user = await requireRole("EDITOR");

  const parsed = parse(formData);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const v = parsed.data;

  await connectDb();

  // The artist the form chose, not whichever one came back first. The
  // schema has always required this field; nothing ever asked for it.
  const artist = await Artist.findById(v.artistId).select("_id").lean();
  if (!artist) {
    return { error: "That artist no longer exists." };
  }

  const slugEn = await uniqueSlug(v.slugEn || slugify(v.titleEn), "slugEn");
  const slugNe = await uniqueSlug(v.slugNe || slugify(v.titleEn), "slugNe");

  const created = await Artwork.create({
    titleEn: v.titleEn,
    titleNe: v.titleNe,
    slugEn,
    slugNe,
    summaryEn: v.summaryEn,
    summaryNe: v.summaryNe,
    storyEn: v.storyEn,
    storyNe: v.storyNe,
    artist: artist._id,
    category: v.categoryId || null,
    place: v.placeId || null,
    themes: v.themeIds,
    type: v.type,
    status: v.status,
    orientation: v.orientation,
    physicalLocation: v.physicalLocation,
    mediumEn: v.mediumEn,
    mediumNe: v.mediumNe,
    widthCm: v.widthCm,
    heightCm: v.heightCm,
    year: v.year,
    priceNpr: v.priceNpr ?? null,
    compareAtNpr: v.compareAtNpr ?? null,
    badges: v.badgeIds,
    // An original is always one of a kind, whatever the form submitted.
    quantity: v.type === "ORIGINAL" ? 1 : (v.quantity ?? 0),
    sizeBand: deriveSizeBand(v.widthCm, v.heightCm),
    featured: v.featured,
    featuredPosition: v.featuredPosition ?? 0,
    seoTitleEn: v.seoTitleEn,
    seoTitleNe: v.seoTitleNe,
    seoDescEn: v.seoDescEn,
    seoDescNe: v.seoDescNe,
    publishedAt: v.status === "DRAFT" ? null : new Date(),
  });

  await audit(user.id, "artwork.create", String(created._id), undefined, created);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
  redirect(`/admin/artworks/${String(created._id)}`);
}

export async function updateArtworkAction(
  id: string,
  _prev: ArtworkFormState,
  formData: FormData,
): Promise<ArtworkFormState> {
  const user = await requireRole("EDITOR");

  const parsed = parse(formData);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const v = parsed.data;

  await connectDb();

  const before = await Artwork.findById(id).lean();
  if (!before) return { error: "That artwork no longer exists." };

  // A sold original must not be edited back into availability by a form post.
  // Returning it to stock is a refund decision, handled by order management.
  if (before.status === "SOLD" && v.status === "AVAILABLE") {
    return {
      error:
        "This piece is sold. Returning it to stock has to go through the order, so that the sale and the refund stay consistent.",
    };
  }

  const updated = await Artwork.findByIdAndUpdate(
    id,
    {
      $set: {
        titleEn: v.titleEn,
        titleNe: v.titleNe,
        slugEn: v.slugEn
          ? await uniqueSlug(v.slugEn, "slugEn", id)
          : before.slugEn,
        slugNe: v.slugNe
          ? await uniqueSlug(v.slugNe, "slugNe", id)
          : before.slugNe,
        summaryEn: v.summaryEn,
        summaryNe: v.summaryNe,
        storyEn: v.storyEn,
        storyNe: v.storyNe,
        artist: v.artistId,
        category: v.categoryId || null,
        place: v.placeId || null,
        themes: v.themeIds,
        type: v.type,
        status: v.status,
        orientation: v.orientation,
        physicalLocation: v.physicalLocation,
        mediumEn: v.mediumEn,
        mediumNe: v.mediumNe,
        widthCm: v.widthCm,
        heightCm: v.heightCm,
        year: v.year,
        priceNpr: v.priceNpr ?? null,
        compareAtNpr: v.compareAtNpr ?? null,
        badges: v.badgeIds,
        quantity: v.type === "ORIGINAL" ? 1 : (v.quantity ?? 0),
        sizeBand: deriveSizeBand(v.widthCm, v.heightCm),
        featured: v.featured,
        featuredPosition: v.featuredPosition ?? 0,
        seoTitleEn: v.seoTitleEn,
        seoTitleNe: v.seoTitleNe,
        seoDescEn: v.seoDescEn,
        seoDescNe: v.seoDescNe,
        publishedAt:
          v.status === "DRAFT" ? null : (before.publishedAt ?? new Date()),
      },
    },
    // Mongoose skips schema validators on update unless asked, and those are
    // part of what keeps an original at quantity 1.
    { returnDocument: "after", runValidators: true },
  );

  await audit(user.id, "artwork.update", id, before, updated);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
  revalidatePath(`/admin/artworks/${id}`);
  return {};
}

/**
 * Soft delete. Nothing is removed: a sold piece is part of the order history
 * and the sold archive keeps its search rankings (proposal section 5.1).
 */
export async function deleteArtworkAction(id: string): Promise<void> {
  const user = await requireRole("ADMIN");
  await connectDb();

  const before = await Artwork.findById(id).lean();
  if (!before) return;

  const after = await Artwork.findByIdAndUpdate(
    id,
    { $set: { deletedAt: new Date(), status: "ARCHIVED", publishedAt: null } },
    { returnDocument: "after" },
  );

  await audit(user.id, "artwork.delete", id, before, after);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
  redirect("/admin/artworks");
}

export async function restoreArtworkAction(id: string): Promise<void> {
  const user = await requireRole("ADMIN");
  await connectDb();

  const before = await Artwork.findById(id).lean();
  if (!before) return;

  const after = await Artwork.findByIdAndUpdate(
    id,
    { $set: { deletedAt: null, status: "DRAFT" } },
    { returnDocument: "after" },
  );

  await audit(user.id, "artwork.restore", id, before, after);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
}
