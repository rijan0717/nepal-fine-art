"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { Model } from "mongoose";
import { z } from "zod";
import {
  connectDb,
  Artwork,
  AuditLog,
  Category,
  Place,
  Theme,
} from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import {
  categorySchema,
  placeSchema,
  resolveBaseSlug,
  themeSchema,
} from "./taxonomy-validation";

export type TaxonomyKind = "category" | "place" | "theme";

export type TaxonomyActionState = {
  ok?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

export type QuickTaxonomyResult =
  | { ok: true; item: { id: string; label: string } }
  | { ok: false; error: string };

/* eslint-disable @typescript-eslint/no-explicit-any */

function modelFor(kind: TaxonomyKind): {
  model: Model<any>;
  entityType: string;
  artworkField: "category" | "place" | "themes";
  label: string;
} {
  switch (kind) {
    case "category":
      return {
        model: Category as Model<any>,
        entityType: "Category",
        artworkField: "category",
        label: "Category",
      };
    case "place":
      return {
        model: Place as Model<any>,
        entityType: "Place",
        artworkField: "place",
        label: "Place",
      };
    case "theme":
      return {
        model: Theme as Model<any>,
        entityType: "Theme",
        artworkField: "themes",
        label: "Theme",
      };
  }
}

async function uniqueTaxonomySlug(
  model: Model<any>,
  base: string,
  field: "slugEn" | "slugNe",
): Promise<string> {
  let candidate = base;
  let n = 1;
  for (;;) {
    const clash = await model.findOne({ [field]: candidate }).select("_id").lean();
    if (!clash) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

function revalidateCatalogue() {
  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/catalogue");
  revalidatePath("/admin/artworks");
  revalidatePath("/admin/artworks/new");
}

async function insertTaxonomyRecord(
  kind: TaxonomyKind,
  actorId: string,
  payload: Record<string, unknown>,
  nameEn: string,
  explicitSlugEn?: string,
  explicitSlugNe?: string,
) {
  const { model, entityType } = modelFor(kind);
  await connectDb();

  const baseEn = resolveBaseSlug(explicitSlugEn, nameEn, kind);
  const baseNe = resolveBaseSlug(explicitSlugNe, nameEn, kind);
  const [slugEn, slugNe] = await Promise.all([
    uniqueTaxonomySlug(model, baseEn, "slugEn"),
    uniqueTaxonomySlug(model, baseNe, "slugNe"),
  ]);

  const created = await model.create({
    ...payload,
    slugEn,
    slugNe,
  });

  await AuditLog.create({
    actor: actorId,
    action: `${kind}.create`,
    entityType,
    entityId: String(created._id),
    after: {
      nameEn: created.nameEn,
      nameNe: created.nameNe ?? null,
      slugEn: created.slugEn,
    },
  });

  revalidateCatalogue();
  return {
    id: String(created._id),
    label: created.nameEn as string,
  };
}

export async function createCategoryAction(
  _prev: TaxonomyActionState,
  formData: FormData,
): Promise<TaxonomyActionState> {
  const actor = await requireRole("EDITOR");

  const parsed = categorySchema.safeParse({
    nameEn: formData.get("nameEn") ?? "",
    nameNe: formData.get("nameNe") ?? "",
    slugEn: formData.get("slugEn") ?? "",
    slugNe: formData.get("slugNe") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionNe: formData.get("descriptionNe") ?? "",
    coverImageUrl: formData.get("coverImageUrl") ?? "",
    position: formData.get("position") ?? "",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const v = parsed.data;
  await insertTaxonomyRecord(
    "category",
    actor.id,
    {
      nameEn: v.nameEn,
      nameNe: v.nameNe,
      descriptionEn: v.descriptionEn,
      descriptionNe: v.descriptionNe,
      coverImageUrl: v.coverImageUrl,
      position: v.position,
    },
    v.nameEn,
    v.slugEn,
    v.slugNe,
  );

  return { ok: `Category "${v.nameEn}" added.` };
}

export async function createThemeAction(
  _prev: TaxonomyActionState,
  formData: FormData,
): Promise<TaxonomyActionState> {
  const actor = await requireRole("EDITOR");

  const parsed = themeSchema.safeParse({
    nameEn: formData.get("nameEn") ?? "",
    nameNe: formData.get("nameNe") ?? "",
    slugEn: formData.get("slugEn") ?? "",
    slugNe: formData.get("slugNe") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionNe: formData.get("descriptionNe") ?? "",
    position: formData.get("position") ?? "",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const v = parsed.data;
  await insertTaxonomyRecord(
    "theme",
    actor.id,
    {
      nameEn: v.nameEn,
      nameNe: v.nameNe,
      descriptionEn: v.descriptionEn,
      descriptionNe: v.descriptionNe,
      position: v.position,
    },
    v.nameEn,
    v.slugEn,
    v.slugNe,
  );

  return { ok: `Theme "${v.nameEn}" added.` };
}

export async function createPlaceAction(
  _prev: TaxonomyActionState,
  formData: FormData,
): Promise<TaxonomyActionState> {
  const actor = await requireRole("EDITOR");

  const parsed = placeSchema.safeParse({
    nameEn: formData.get("nameEn") ?? "",
    nameNe: formData.get("nameNe") ?? "",
    slugEn: formData.get("slugEn") ?? "",
    slugNe: formData.get("slugNe") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionNe: formData.get("descriptionNe") ?? "",
    province: formData.get("province") ?? "",
    district: formData.get("district") ?? "",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const v = parsed.data;
  await insertTaxonomyRecord(
    "place",
    actor.id,
    {
      nameEn: v.nameEn,
      nameNe: v.nameNe,
      descriptionEn: v.descriptionEn,
      descriptionNe: v.descriptionNe,
      province: v.province,
      district: v.district,
    },
    v.nameEn,
    v.slugEn,
    v.slugNe,
  );

  return { ok: `Place "${v.nameEn}" added.` };
}

export async function deleteTaxonomyAction(
  kind: TaxonomyKind,
  id: string,
): Promise<void> {
  const actor = await requireRole("EDITOR");
  if (!/^[a-f0-9]{24}$/i.test(id)) return;

  const { model, entityType, artworkField } = modelFor(kind);
  await connectDb();

  // Protect artworks from dangling taxonomy references.
  const inUse = await Artwork.countDocuments({
    [artworkField]: id,
    deletedAt: null,
  });
  if (inUse > 0) return;

  const deleted = await model.findByIdAndDelete(id).lean();
  if (!deleted) return;

  await AuditLog.create({
    actor: actor.id,
    action: `${kind}.delete`,
    entityType,
    entityId: id,
    before: {
      nameEn: (deleted as any).nameEn,
      slugEn: (deleted as any).slugEn,
    },
  });

  revalidateCatalogue();
}

/**
 * Inline quick-create actions used inside ArtworkForm so editors can add a
 * missing Category, Place, or Theme without leaving the artwork they are writing.
 */
export async function quickCreateTaxonomyAction(input: {
  kind: TaxonomyKind;
  nameEn: string;
  nameNe?: string;
  province?: string;
}): Promise<QuickTaxonomyResult> {
  const actor = await requireRole("EDITOR");

  if (input.kind === "place") {
    const parsed = placeSchema.safeParse({
      nameEn: input.nameEn,
      nameNe: input.nameNe ?? "",
      province: input.province ?? "",
    });
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid place details",
      };
    }
    const item = await insertTaxonomyRecord(
      "place",
      actor.id,
      {
        nameEn: parsed.data.nameEn,
        nameNe: parsed.data.nameNe,
        province: parsed.data.province,
      },
      parsed.data.nameEn,
    );
    return { ok: true, item };
  }

  const schema = input.kind === "category" ? categorySchema : themeSchema;
  const parsed = schema.safeParse({
    nameEn: input.nameEn,
    nameNe: input.nameNe ?? "",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid details",
    };
  }

  const item = await insertTaxonomyRecord(
    input.kind,
    actor.id,
    {
      nameEn: parsed.data.nameEn,
      nameNe: parsed.data.nameNe,
      position: parsed.data.position,
    },
    parsed.data.nameEn,
  );
  return { ok: true, item };
}

export async function updateCategoryImageAction(
  categoryId: string,
  coverImageUrl: string | null,
): Promise<{ ok: true; coverImageUrl: string | null } | { ok: false; error: string }> {
  const actor = await requireRole("EDITOR");
  if (!/^[a-f0-9]{24}$/i.test(categoryId)) {
    return { ok: false, error: "Invalid category id." };
  }

  const trimmed = coverImageUrl?.trim() || null;
  if (trimmed !== null) {
    const valid = categorySchema.shape.coverImageUrl.safeParse(trimmed);
    if (!valid.success) {
      return { ok: false, error: "Enter a valid image path or URL." };
    }
  }

  await connectDb();
  const before = await Category.findById(categoryId)
    .select("nameEn coverImageUrl")
    .lean();
  if (!before) {
    return { ok: false, error: "Category not found." };
  }

  await Category.findByIdAndUpdate(categoryId, {
    $set: { coverImageUrl: trimmed },
  });

  await AuditLog.create({
    actor: actor.id,
    action: "category.image.update",
    entityType: "Category",
    entityId: categoryId,
    before: { coverImageUrl: (before as any).coverImageUrl ?? null },
    after: { coverImageUrl: trimmed },
  });

  revalidateCatalogue();
  return { ok: true, coverImageUrl: trimmed };
}
