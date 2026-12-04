"use server";

import { revalidatePath, updateTag } from "next/cache";
import { connectDb, AuditLog, Artwork } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import { cmsDb } from "@/lib/cms/prisma";

/**
 * Acting on several rows at once.
 *
 * Three rules shape all of it:
 *
 *   1. **Ids are validated, then filtered by the action's own conditions.**
 *      A bulk update takes its ids from checkboxes in a form, which means
 *      from the browser, which means from anybody. Every query here is
 *      scoped by the same conditions the single-record action uses, so a
 *      forged id either matches nothing or matches something the caller
 *      was entitled to change anyway.
 *
 *   2. **Nothing here deletes.** "Archive" soft-deletes an artwork, the
 *      same as the single-record action: a sold archive keeps its search
 *      rankings and a URL that has been shared should not start 404ing
 *      because somebody ticked twenty boxes. There is no bulk hard delete
 *      and there should not be one.
 *
 *   3. **One audit row per record**, not one per batch. "Published 14
 *      artworks" is useless six months later when the question is which
 *      one went live by mistake.
 */

export type BulkState = { ok?: string; error?: string };

const OBJECT_ID = /^[a-f0-9]{24}$/i;

function idsFrom(formData: FormData): string[] {
  return formData
    .getAll("ids")
    .map(String)
    .filter((id) => OBJECT_ID.test(id))
    // A cap, so a crafted form cannot ask the database to rewrite the
    // whole collection in one request.
    .slice(0, 200);
}

export async function bulkArtworkAction(
  _prev: BulkState,
  formData: FormData,
): Promise<BulkState> {
  const user = await requireRole("EDITOR");

  const action = String(formData.get("action") ?? "");
  const ids = idsFrom(formData);

  if (ids.length === 0) return { error: "Nothing was selected." };

  await connectDb();

  // Read before, so the audit rows say what each record actually changed
  // from rather than what the batch was asked to do.
  const before = await Artwork.find({ _id: { $in: ids }, deletedAt: null })
    .select("titleEn status publishedAt deletedAt")
    .lean();

  if (before.length === 0) return { error: "Those records no longer exist." };

  let set: Record<string, unknown>;
  let verb: string;

  switch (action) {
    case "publish":
      // AVAILABLE rather than merely "published": a piece with a publish
      // date and a DRAFT status is invisible on the storefront, which is
      // not what anybody means by publish.
      set = { status: "AVAILABLE", publishedAt: new Date() };
      verb = "publish";
      break;
    case "hide":
      set = { status: "DRAFT", publishedAt: null };
      verb = "hide";
      break;
    case "sold":
      set = { status: "SOLD" };
      verb = "mark sold";
      break;
    case "archive":
      if (user.role !== "ADMIN") {
        return { error: "Only an administrator can archive artworks." };
      }
      set = { deletedAt: new Date(), status: "ARCHIVED", publishedAt: null };
      verb = "archive";
      break;
    default:
      return { error: "That is not an action." };
  }

  await Artwork.updateMany({ _id: { $in: ids }, deletedAt: null }, { $set: set });

  await AuditLog.insertMany(
    before.map((record) => ({
      actor: user.id,
      action: `artwork.bulk.${verb.replace(/\s/g, "-")}`,
      entityType: "Artwork",
      entityId: String(record._id),
      before: { status: record.status, publishedAt: record.publishedAt },
      after: set,
    })),
  );

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/artworks");

  const n = before.length;
  return { ok: `${n} artwork${n === 1 ? "" : "s"} updated.` };
}

/**
 * Posts and pages, which live in the other datastore.
 *
 * `publishedAt` is set once and kept, exactly as the single-record CMS
 * action does it — a bulk publish must not move the date on something
 * that was already published, or a tidying-up pass reorders the blog.
 */
export async function bulkPostAction(
  _prev: BulkState,
  formData: FormData,
): Promise<BulkState> {
  const user = await requireRole("EDITOR");

  const action = String(formData.get("action") ?? "");
  const ids = formData.getAll("ids").map(String).slice(0, 200);
  if (ids.length === 0) return { error: "Nothing was selected." };

  const rows = await cmsDb.post.findMany({
    where: { id: { in: ids } },
    select: { id: true, status: true, publishedAt: true },
  });
  if (rows.length === 0) return { error: "Those posts no longer exist." };

  if (action === "publish") {
    const now = new Date();
    await Promise.all(
      rows.map((row) =>
        cmsDb.post.update({
          where: { id: row.id },
          data: {
            status: "PUBLISHED",
            publishedAt: row.publishedAt ?? now,
          },
        }),
      ),
    );
  } else if (action === "hide") {
    await cmsDb.post.updateMany({
      where: { id: { in: ids } },
      data: { status: "DRAFT" },
    });
  } else {
    return { error: "That is not an action." };
  }

  await connectDb();
  await AuditLog.insertMany(
    rows.map((row) => ({
      actor: user.id,
      action: `post.bulk.${action}`,
      entityType: "Post",
      entityId: row.id,
      before: { status: row.status },
      after: { status: action === "publish" ? "PUBLISHED" : "DRAFT" },
    })),
  );

  revalidatePath("/admin/posts");
  revalidatePath("/blog");

  const n = rows.length;
  return { ok: `${n} post${n === 1 ? "" : "s"} updated.` };
}
