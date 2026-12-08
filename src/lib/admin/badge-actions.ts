"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb, Artwork, AuditLog, Badge } from "@/lib/db";
import { BADGE_TONES } from "@/lib/badges/tones";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import { requireRole } from "@/lib/auth/guards";

/**
 * Creating, editing, reordering and removing editorial badges.
 *
 * Modelled on `taxonomy-actions.ts` and deliberately NOT folded into it.
 * A badge has no slug, no SEO fields and no cover image, because it is a
 * label rather than a browsable page — see the note on `badgeSchema`.
 * Threading a fourth "kind" with half the fields missing through those
 * helpers would make every one of them read "unless it is a badge".
 *
 * EDITOR is the bar, matching the taxonomy actions: deciding that a piece
 * is a best seller is editorial work, not an administrative one.
 *
 * Every write is audited. A badge changes what a buyer is told about a
 * piece — "Antique piece" is a claim about provenance — so who applied
 * it and when is worth keeping.
 */

export type BadgeActionState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

const OBJECT_ID = /^[a-f0-9]{24}$/i;

const badgeSchema = z.object({
  nameEn: z.string().trim().min(1, "A name is required").max(40),
  nameNe: z.string().trim().max(60).optional().or(z.literal("")),
  tone: z.enum(BADGE_TONES),
  position: z.coerce.number().int().min(0).max(9999).default(0),
  published: z.boolean().default(true),
});

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}

/**
 * Badges ride on artwork cards, so the artwork cache has to drop as well
 * as the admin pages — renaming a badge with the gallery still cached
 * would show the old label until the cache lapsed on its own.
 */
function revalidateBadges() {
  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/badges");
  revalidatePath("/admin/artworks");
  revalidatePath("/admin/artworks/new");
}

function parse(formData: FormData) {
  return badgeSchema.safeParse({
    nameEn: formData.get("nameEn"),
    nameNe: formData.get("nameNe") ?? "",
    tone: formData.get("tone") ?? "accent",
    position: formData.get("position") ?? 0,
    published: formData.get("published") === "on",
  });
}

export async function createBadgeAction(
  _prev: BadgeActionState,
  formData: FormData,
): Promise<BadgeActionState> {
  const actor = await requireRole("EDITOR");

  const parsed = parse(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { nameEn, nameNe, tone, position, published } = parsed.data;
  await connectDb();

  // Two badges with the same name would be indistinguishable on a card
  // and impossible to tell apart in the artwork form's picker.
  const clash = await Badge.findOne({
    nameEn: new RegExp(`^${escapeRegex(nameEn)}$`, "i"),
  })
    .select("_id")
    .lean();
  if (clash) return { error: `There is already a badge called "${nameEn}".` };

  const created = await Badge.create({
    nameEn,
    // Empty string rather than null: `translatable()` declares a plain
    // String with no null default, and "" is what clearing the field in
    // the form actually sends.
    nameNe: nameNe || "",
    tone,
    position,
    published,
  });

  await AuditLog.create({
    actor: actor.id,
    action: "badge.create",
    entityType: "Badge",
    entityId: String(created._id),
    after: { nameEn, nameNe: nameNe || null, tone, published },
  });

  revalidateBadges();
  return { ok: `Added "${nameEn}".` };
}

export async function updateBadgeAction(
  _prev: BadgeActionState,
  formData: FormData,
): Promise<BadgeActionState> {
  const actor = await requireRole("EDITOR");

  const id = String(formData.get("id") ?? "");
  if (!OBJECT_ID.test(id)) return { error: "That badge no longer exists." };

  const parsed = parse(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { nameEn, nameNe, tone, position, published } = parsed.data;
  await connectDb();

  const before = await Badge.findById(id).lean();
  if (!before) return { error: "That badge no longer exists." };

  const clash = await Badge.findOne({
    _id: { $ne: id },
    nameEn: new RegExp(`^${escapeRegex(nameEn)}$`, "i"),
  })
    .select("_id")
    .lean();
  if (clash) return { error: `There is already a badge called "${nameEn}".` };

  await Badge.updateOne(
    { _id: id },
    { $set: { nameEn, nameNe: nameNe || "", tone, position, published } },
  );

  await AuditLog.create({
    actor: actor.id,
    action: "badge.update",
    entityType: "Badge",
    entityId: id,
    before: {
      nameEn: before.nameEn,
      nameNe: before.nameNe ?? null,
      tone: before.tone,
      published: before.published,
    },
    after: { nameEn, nameNe: nameNe || null, tone, published },
  });

  revalidateBadges();
  return { ok: "Saved." };
}

/**
 * Deleting a badge, and taking it off every piece that wore it.
 *
 * The `$pull` is the part that matters. Without it the artworks keep an
 * id pointing at nothing: the populate then yields a bare ObjectId, and
 * the card renders a pill with no name on it. Unpublishing is offered in
 * the form for anyone who wants the tagging kept.
 */
export async function deleteBadgeAction(
  _prev: BadgeActionState,
  formData: FormData,
): Promise<BadgeActionState> {
  const actor = await requireRole("EDITOR");

  const id = String(formData.get("id") ?? "");
  if (!OBJECT_ID.test(id)) return { error: "That badge no longer exists." };

  await connectDb();
  const before = await Badge.findById(id).lean();
  if (!before) return { error: "That badge no longer exists." };

  const { modifiedCount } = await Artwork.updateMany(
    { badges: id },
    { $pull: { badges: id } },
  );
  await Badge.deleteOne({ _id: id });

  await AuditLog.create({
    actor: actor.id,
    action: "badge.delete",
    entityType: "Badge",
    entityId: id,
    before: { nameEn: before.nameEn, tone: before.tone },
    after: { removedFromArtworks: modifiedCount },
  });

  revalidateBadges();
  return {
    ok:
      modifiedCount > 0
        ? `Deleted "${before.nameEn}" and removed it from ${modifiedCount} ${
            modifiedCount === 1 ? "piece" : "pieces"
          }.`
        : `Deleted "${before.nameEn}".`,
  };
}

/** A name going into a RegExp is untrusted input until it is escaped. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
