"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COMMISSION_KINDS, DEFAULT_COMMISSION_KIND } from "./kinds";
import { connectDb, AuditLog, CommissionWork } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { slugify } from "@/lib/artworks/schema";
import { processUpload } from "@/lib/media/process";
import { MAX_UPLOAD_BYTES } from "@/lib/media/constants";
import { getStorage } from "@/lib/media/storage";
import { COMMISSIONS_TAG } from "./queries";

/**
 * Managing the commissioned-work portfolio.
 *
 * EDITOR and above, audited, and shaped like the artwork actions it sits
 * beside — same slug uniqueness, same soft delete, same cache tag update —
 * because a second set of conventions for a second collection is how an
 * admin becomes unpredictable to the person using it.
 */

export type CommissionFormState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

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
    entityType: "CommissionWork",
    entityId,
    before:
      before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
    after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
  });
}

async function uniqueSlug(
  base: string,
  field: "slugEn" | "slugNe",
  excludeId?: string,
): Promise<string> {
  let candidate = base || "commission";
  let n = 1;
  for (;;) {
    const clash = await CommissionWork.findOne({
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

const number = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => {
    if (v === undefined || v === "" || v === null) return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  });

const commissionSchema = z.object({
  /* Defaulted rather than required: a piece whose kind nobody chose is
     still a piece worth publishing, and OTHER is honest about it. */
  kind: z.enum(COMMISSION_KINDS).default(DEFAULT_COMMISSION_KIND),
  titleEn: z.string().trim().min(1, "A title is required").max(200),
  titleNe: z.string().trim().max(200).optional(),
  slugEn: z.string().trim().max(200).optional(),
  slugNe: z.string().trim().max(200).optional(),
  summaryEn: z.string().trim().max(500).optional(),
  summaryNe: z.string().trim().max(500).optional(),
  briefEn: z.string().trim().max(8000).optional(),
  briefNe: z.string().trim().max(8000).optional(),
  processEn: z.string().trim().max(8000).optional(),
  processNe: z.string().trim().max(8000).optional(),
  mediumEn: z.string().trim().max(200).optional(),
  mediumNe: z.string().trim().max(200).optional(),
  clientCreditEn: z.string().trim().max(200).optional(),
  clientCreditNe: z.string().trim().max(200).optional(),
  widthCm: number,
  heightCm: number,
  year: number,
  weeksTaken: number,
  position: number,
  published: z.boolean().default(false),
});

function parse(formData: FormData) {
  return commissionSchema.safeParse({
    kind: formData.get("kind") || undefined,
    titleEn: formData.get("titleEn"),
    titleNe: formData.get("titleNe") || undefined,
    slugEn: formData.get("slugEn") || undefined,
    slugNe: formData.get("slugNe") || undefined,
    summaryEn: formData.get("summaryEn") || undefined,
    summaryNe: formData.get("summaryNe") || undefined,
    briefEn: formData.get("briefEn") || undefined,
    briefNe: formData.get("briefNe") || undefined,
    processEn: formData.get("processEn") || undefined,
    processNe: formData.get("processNe") || undefined,
    mediumEn: formData.get("mediumEn") || undefined,
    mediumNe: formData.get("mediumNe") || undefined,
    clientCreditEn: formData.get("clientCreditEn") || undefined,
    clientCreditNe: formData.get("clientCreditNe") || undefined,
    widthCm: formData.get("widthCm") || undefined,
    heightCm: formData.get("heightCm") || undefined,
    year: formData.get("year") || undefined,
    weeksTaken: formData.get("weeksTaken") || undefined,
    position: formData.get("position") || undefined,
    published: formData.get("published") === "on",
  });
}

export async function createCommissionAction(
  _prev: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  const user = await requireRole("EDITOR");

  const parsed = parse(formData);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const v = parsed.data;

  await connectDb();

  const slugEn = await uniqueSlug(v.slugEn || slugify(v.titleEn), "slugEn");
  const slugNe = await uniqueSlug(v.slugNe || slugify(v.titleEn), "slugNe");

  const created = await CommissionWork.create({
    ...stripUndefined(v),
    slugEn,
    slugNe,
    publishedAt: v.published ? new Date() : null,
  });

  await audit(
    user.id,
    "commission.create",
    String(created._id),
    undefined,
    created,
  );

  updateTag(COMMISSIONS_TAG);
  revalidatePath("/admin/commissions");
  redirect(`/admin/commissions/${String(created._id)}`);
}

export async function updateCommissionAction(
  id: string,
  _prev: CommissionFormState,
  formData: FormData,
): Promise<CommissionFormState> {
  const user = await requireRole("EDITOR");
  if (!/^[a-f0-9]{24}$/i.test(id))
    return { error: "That record no longer exists." };

  const parsed = parse(formData);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const v = parsed.data;

  await connectDb();
  const before: any = await CommissionWork.findById(id).lean();
  if (!before) return { error: "That record no longer exists." };

  const slugEn = await uniqueSlug(v.slugEn || before.slugEn, "slugEn", id);
  const slugNe = await uniqueSlug(v.slugNe || before.slugNe, "slugNe", id);

  const after = await CommissionWork.findByIdAndUpdate(
    id,
    {
      $set: {
        ...stripUndefined(v),
        slugEn,
        slugNe,
        // Set once and kept, like the CMS's publish date: fixing a typo
        // must not move a piece to the top of the portfolio.
        publishedAt: v.published ? (before.publishedAt ?? new Date()) : null,
      },
    },
    { returnDocument: "after" },
  );

  await audit(user.id, "commission.update", id, before, after);

  updateTag(COMMISSIONS_TAG);
  revalidatePath("/admin/commissions");
  revalidatePath(`/admin/commissions/${id}`);
  return { ok: "saved" };
}

/** Soft delete, for the same reason artworks have one: a portfolio page
 *  that has been linked to should not start returning 404. */
export async function deleteCommissionAction(id: string): Promise<void> {
  const user = await requireRole("ADMIN");
  if (!/^[a-f0-9]{24}$/i.test(id)) return;

  await connectDb();
  const before = await CommissionWork.findById(id).lean();
  if (!before) return;

  const after = await CommissionWork.findByIdAndUpdate(
    id,
    { $set: { deletedAt: new Date(), publishedAt: null } },
    { returnDocument: "after" },
  );

  await audit(user.id, "commission.delete", id, before, after);

  updateTag(COMMISSIONS_TAG);
  revalidatePath("/admin/commissions");
  redirect("/admin/commissions");
}

/** Drops keys Zod left undefined, so a blank optional field does not
 *  overwrite a stored value with `undefined` on update. */
function stripUndefined<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key, v]) => v !== undefined && key !== "published",
    ),
  );
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

export type CommissionMediaState = { ok?: boolean; error?: string };

/**
 * Adds one photograph to a commission.
 *
 * The same pipeline the catalogue uses — decode before trusting, downscale,
 * strip EXIF, generate renditions — rather than a second, looser path. A
 * commission photograph is still the artist's work and a client's home, so
 * the GPS tag coming off a phone photo matters here at least as much as it
 * does in the gallery.
 */
export async function uploadCommissionImageAction(
  commissionId: string,
  _prev: CommissionMediaState,
  formData: FormData,
): Promise<CommissionMediaState> {
  const user = await requireRole("EDITOR");
  if (!/^[a-f0-9]{24}$/i.test(commissionId)) {
    return { error: "That record no longer exists." };
  }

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
  const work = await CommissionWork.findOne({
    _id: commissionId,
    deletedAt: null,
  });
  if (!work) return { error: "That record no longer exists." };

  const processed = await processUpload(
    Buffer.from(await file.arrayBuffer()),
    file.type,
  );
  if (!processed.ok) return { error: processed.error };

  const { image } = processed;
  const storage = getStorage();

  // Derivatives first, database row last: the worst case is an orphaned
  // file rather than a record pointing at nothing.
  const urlByKey = new Map<string, string>();
  try {
    for (const rendition of image.renditions) {
      const stored = await storage.putDerivative(
        rendition.key,
        rendition.data,
        rendition.contentType,
      );
      urlByKey.set(rendition.key, stored.url);
    }
    if (image.master) {
      await storage.putMaster(image.master.key, image.master.data);
    }
  } catch {
    return { error: "That image could not be stored." };
  }

  // The JPEG is the stored src for the same reason the catalogue uses it:
  // every browser reads it, and Next re-encodes per request anyway.
  const url = urlByKey.get(`${image.id}.jpg`);
  const thumbUrl = urlByKey.get(`${image.id}-thumb.jpg`);
  if (!url) return { error: "That image could not be stored." };

  await CommissionWork.updateOne(
    { _id: commissionId },
    {
      $push: {
        images: {
          mediaId: image.id,
          url,
          thumbUrl,
          blurDataUrl: image.blurDataUrl,
          width: image.width,
          height: image.height,
          focalX: image.focalX,
          focalY: image.focalY,
          inSitu: formData.get("inSitu") === "on",
          position: work.images?.length ?? 0,
        },
      },
    },
  );

  await audit(user.id, "commission.image.add", commissionId, undefined, {
    mediaId: image.id,
  });

  updateTag(COMMISSIONS_TAG);
  revalidatePath(`/admin/commissions/${commissionId}`);
  return { ok: true };
}

export async function removeCommissionImageAction(
  commissionId: string,
  imageId: string,
): Promise<void> {
  const user = await requireRole("EDITOR");
  if (!/^[a-f0-9]{24}$/i.test(commissionId)) return;
  if (!/^[a-f0-9]{24}$/i.test(imageId)) return;

  await connectDb();
  await CommissionWork.updateOne(
    { _id: commissionId },
    { $pull: { images: { _id: imageId } } },
  );

  await audit(
    user.id,
    "commission.image.remove",
    commissionId,
    { imageId },
    undefined,
  );

  updateTag(COMMISSIONS_TAG);
  revalidatePath(`/admin/commissions/${commissionId}`);
}
