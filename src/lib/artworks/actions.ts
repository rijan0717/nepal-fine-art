"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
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
  await prisma.auditLog.create({
    data: {
      actorId,
      action,
      entityType: "Artwork",
      entityId,
      before: before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
      after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
    },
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
    const clash = await prisma.artwork.findFirst({
      where: { [field]: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    });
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
    storyEn: formData.get("storyEn"),
    storyNe: formData.get("storyNe"),
    type: formData.get("type"),
    status: formData.get("status"),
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

  const artist = await prisma.artist.findFirst({ select: { id: true } });
  if (!artist) {
    return { error: "No artist exists yet. Seed the database first." };
  }

  const slugEn = await uniqueSlug(v.slugEn || slugify(v.titleEn), "slugEn");
  const slugNe = await uniqueSlug(
    v.slugNe || slugify(v.titleEn),
    "slugNe",
  );

  const created = await prisma.artwork.create({
    data: {
      titleEn: v.titleEn,
      titleNe: v.titleNe,
      slugEn,
      slugNe,
      storyEn: v.storyEn,
      storyNe: v.storyNe,
      artistId: artist.id,
      categoryId: v.categoryId || null,
      placeId: v.placeId || null,
      type: v.type,
      status: v.status,
      physicalLocation: v.physicalLocation,
      mediumEn: v.mediumEn,
      mediumNe: v.mediumNe,
      widthCm: v.widthCm,
      heightCm: v.heightCm,
      year: v.year,
      priceNpr: v.priceNpr?.toString(),
      // An original is always one of a kind, whatever the form submitted.
      quantity: v.type === "ORIGINAL" ? 1 : (v.quantity ?? 0),
      sizeBand: deriveSizeBand(v.widthCm, v.heightCm),
      seoTitleEn: v.seoTitleEn,
      seoTitleNe: v.seoTitleNe,
      seoDescEn: v.seoDescEn,
      seoDescNe: v.seoDescNe,
      publishedAt: v.status === "DRAFT" ? null : new Date(),
      themes: {
        create: v.themeIds.map((themeId, position) => ({ themeId, position })),
      },
    },
  });

  await audit(user.id, "artwork.create", created.id, undefined, created);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
  redirect(`/admin/artworks/${created.id}`);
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

  const before = await prisma.artwork.findUnique({
    where: { id },
    include: { themes: true },
  });
  if (!before) return { error: "That artwork no longer exists." };

  // A sold original must not be edited back into availability by a form post.
  // Returning it to stock is a refund decision, handled by order management.
  if (before.status === "SOLD" && v.status === "AVAILABLE") {
    return {
      error:
        "This piece is sold. Returning it to stock has to go through the order, so that the sale and the refund stay consistent.",
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.artworkTheme.deleteMany({ where: { artworkId: id } });
    return tx.artwork.update({
      where: { id },
      data: {
        titleEn: v.titleEn,
        titleNe: v.titleNe,
        slugEn: v.slugEn
          ? await uniqueSlug(v.slugEn, "slugEn", id)
          : before.slugEn,
        slugNe: v.slugNe
          ? await uniqueSlug(v.slugNe, "slugNe", id)
          : before.slugNe,
        storyEn: v.storyEn,
        storyNe: v.storyNe,
        categoryId: v.categoryId || null,
        placeId: v.placeId || null,
        type: v.type,
        status: v.status,
        physicalLocation: v.physicalLocation,
        mediumEn: v.mediumEn,
      mediumNe: v.mediumNe,
        widthCm: v.widthCm,
        heightCm: v.heightCm,
        year: v.year,
        priceNpr: v.priceNpr?.toString() ?? null,
        quantity: v.type === "ORIGINAL" ? 1 : (v.quantity ?? 0),
        sizeBand: deriveSizeBand(v.widthCm, v.heightCm),
        seoTitleEn: v.seoTitleEn,
        seoTitleNe: v.seoTitleNe,
        seoDescEn: v.seoDescEn,
        seoDescNe: v.seoDescNe,
        publishedAt:
          v.status === "DRAFT" ? null : (before.publishedAt ?? new Date()),
        themes: {
          create: v.themeIds.map((themeId, position) => ({
            themeId,
            position,
          })),
        },
      },
    });
  });

  await audit(user.id, "artwork.update", id, before, updated);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
  revalidatePath(`/admin/artworks/${id}`);
  return {};
}

/**
 * Soft delete. Nothing is removed from the database: a sold piece is part of
 * the order history and the sold archive keeps its search rankings
 * (proposal section 5.1).
 */
export async function deleteArtworkAction(id: string): Promise<void> {
  const user = await requireRole("ADMIN");

  const before = await prisma.artwork.findUnique({ where: { id } });
  if (!before) return;

  const after = await prisma.artwork.update({
    where: { id },
    data: { deletedAt: new Date(), status: "ARCHIVED", publishedAt: null },
  });

  await audit(user.id, "artwork.delete", id, before, after);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
  redirect("/admin/artworks");
}

export async function restoreArtworkAction(id: string): Promise<void> {
  const user = await requireRole("ADMIN");

  const before = await prisma.artwork.findUnique({ where: { id } });
  if (!before) return;

  const after = await prisma.artwork.update({
    where: { id },
    data: { deletedAt: null, status: "DRAFT" },
  });

  await audit(user.id, "artwork.restore", id, before, after);
  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");
}
