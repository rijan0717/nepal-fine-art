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
  // The row being edited, excluded from the clash check. Without this an
  // update that does not touch the name still "clashes" with itself and
  // walks the slug to -2, -3, -4 on every save — quietly breaking every
  // link to that page.
  ignoreId?: string,
): Promise<string> {
  let candidate = base;
  let n = 1;
  for (;;) {
    const clash = await model.findOne({ [field]: candidate }).select("_id").lean();
    if (!clash || (ignoreId && String((clash as any)._id) === ignoreId)) {
      return candidate;
    }
    n += 1;
    candidate = `${base}-${n}`;
  }
}

/**
 * Field errors from either taxonomy schema.
 *
 * `updateTaxonomyAction` validates with the place schema or the
 * category one depending on the kind, and `z.flattenError` is generic
 * over the parsed shape — so the union of the two error types does not
 * satisfy either overload. The shape is irrelevant here: all that is
 * wanted is field name to messages.
 */
function fieldErrorsOf(error: z.ZodError<any>): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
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


/**
 * Editing a category, theme or place.
 *
 * One action for all three kinds rather than three near-identical ones:
 * the only thing that differs is which schema validates the payload and
 * which collection it lands in, and `modelFor` already answers both.
 * The create actions are separate because each has its own
 * `useActionState` form; this one is driven by a single edit form that
 * carries its kind.
 *
 * SLUGS ARE PRESERVED UNLESS DELIBERATELY CHANGED. A slug is a public
 * URL — changing it breaks every link and every search result pointing
 * at that page. So an empty slug field means "keep what is there", not
 * "regenerate from the name", and renaming a category does NOT silently
 * move its page.
 */
export async function updateTaxonomyAction(
  _prev: TaxonomyActionState,
  formData: FormData,
): Promise<TaxonomyActionState> {
  const actor = await requireRole("EDITOR");

  const kind = String(formData.get("kind") ?? "") as TaxonomyKind;
  const id = String(formData.get("id") ?? "");
  if (!id || !["category", "place", "theme"].includes(kind)) {
    return { error: "That record could not be identified." };
  }

  const schema =
    kind === "place" ? placeSchema : kind === "theme" ? themeSchema : categorySchema;

  const parsed = schema.safeParse({
    nameEn: formData.get("nameEn") ?? "",
    nameNe: formData.get("nameNe") ?? "",
    slugEn: formData.get("slugEn") ?? "",
    slugNe: formData.get("slugNe") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionNe: formData.get("descriptionNe") ?? "",
    ...(kind === "place"
      ? {
          province: formData.get("province") ?? "",
          district: formData.get("district") ?? "",
        }
      : {
          coverImageUrl: formData.get("coverImageUrl") ?? "",
          position: formData.get("position") ?? "",
        }),
  });

  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error) };
  }

  const v = parsed.data as any;
  const { model, entityType, label } = modelFor(kind);

  await connectDb();
  const existing = await model.findById(id).lean();
  if (!existing) return { error: "That record no longer exists." };

  // Only when the editor typed a slug. Empty means keep the current one.
  const slugEn = v.slugEn
    ? await uniqueTaxonomySlug(
        model,
        resolveBaseSlug(v.slugEn, v.nameEn, kind),
        "slugEn",
        id,
      )
    : (existing as any).slugEn;
  const slugNe = v.slugNe
    ? await uniqueTaxonomySlug(
        model,
        resolveBaseSlug(v.slugNe, v.nameEn, kind),
        "slugNe",
        id,
      )
    : (existing as any).slugNe;

  const payload: Record<string, unknown> = {
    nameEn: v.nameEn,
    nameNe: v.nameNe ?? null,
    descriptionEn: v.descriptionEn ?? null,
    descriptionNe: v.descriptionNe ?? null,
    slugEn,
    slugNe,
  };

  if (kind === "place") {
    payload.province = v.province ?? null;
    payload.district = v.district ?? null;
  } else {
    payload.coverImageUrl = v.coverImageUrl ?? null;
    payload.position = v.position ?? 0;
  }

  await model.findByIdAndUpdate(id, { $set: payload });

  // Before AND after, because a rename is the change most often queried
  // later — "what was this called?" is not answerable from the after.
  await AuditLog.create({
    actor: actor.id,
    action: `${kind}.update`,
    entityType,
    entityId: id,
    before: {
      nameEn: (existing as any).nameEn,
      slugEn: (existing as any).slugEn,
    },
    after: { nameEn: v.nameEn, slugEn },
  });

  revalidateCatalogue();
  return { ok: `${label} "${v.nameEn}" saved.` };
}
