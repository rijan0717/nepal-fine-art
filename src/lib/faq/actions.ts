"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb, Faq } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { FALLBACK_FAQS } from "./fallback";
import { FAQ_TAG } from "./queries";

/**
 * Creating, editing, reordering and deleting questions.
 *
 * EDITOR and above, enforced here. These actions are public HTTP
 * endpoints whatever the admin screen shows, so the role check is the
 * control and the sidebar is only a convenience.
 *
 * Nepali is optional on every field. An English-only question is
 * publishable — the page falls back per field — because a wrong answer
 * nobody can edit until a translator is free is worse than an
 * untranslated one.
 */

export type FaqState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const schema = z.object({
  questionEn: z.string().trim().min(1, "The English question is required").max(300),
  questionNe: z.string().trim().max(300).optional(),
  answerEn: z.string().trim().min(1, "The English answer is required").max(4000),
  answerNe: z.string().trim().max(4000).optional(),
  position: z.coerce.number().int().min(0).max(999).default(0),
  published: z.coerce.boolean().default(true),
});

function parse(formData: FormData) {
  return schema.safeParse({
    questionEn: formData.get("questionEn"),
    questionNe: formData.get("questionNe") ?? "",
    answerEn: formData.get("answerEn"),
    answerNe: formData.get("answerNe") ?? "",
    position: formData.get("position") ?? 0,
    // An unchecked checkbox sends nothing at all, which `coerce.boolean`
    // would read as false — which is what is wanted here, but only
    // because the control is a checkbox. Said out loud because the next
    // person to add a field will not expect it.
    published: formData.get("published") === "on",
  });
}

function done() {
  updateTag(FAQ_TAG);
  revalidatePath("/admin/faqs");
}

export async function createFaqAction(
  _state: FaqState,
  formData: FormData,
): Promise<FaqState> {
  await requireRole("EDITOR");

  const parsed = parse(formData);
  if (!parsed.success) {
    return {
      error: "Please check the fields below.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  await connectDb();
  await Faq.create(parsed.data);
  done();
  return { ok: true };
}

export async function updateFaqAction(formData: FormData): Promise<void> {
  await requireRole("EDITOR");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const parsed = parse(formData);
  if (!parsed.success) return;

  await connectDb();
  await Faq.findByIdAndUpdate(id, { $set: parsed.data });
  done();
}

/**
 * Deleting is permanent and has no undo, so the form that calls it asks
 * first. Unpublishing is the reversible option and is one checkbox away
 * on the same row.
 */
export async function deleteFaqAction(formData: FormData): Promise<void> {
  await requireRole("EDITOR");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await connectDb();
  await Faq.findByIdAndDelete(id);
  done();
}

/**
 * Write the built-in questions into an empty collection.
 *
 * Refuses when anything is already there, so it cannot overwrite edited
 * copy — this is a way to START from the reviewed text, not a reset
 * button. The admin screen only offers it while the collection is
 * empty, and this check is what makes that true rather than merely
 * likely.
 */
export async function seedFaqsAction(): Promise<void> {
  await requireRole("EDITOR");

  await connectDb();
  if ((await Faq.countDocuments({})) > 0) return;

  const en = FALLBACK_FAQS.en;
  const ne = FALLBACK_FAQS.ne;

  await Faq.insertMany(
    en.map((item, i) => ({
      questionEn: item.q,
      answerEn: item.a,
      // Paired by position, which is how the two arrays were written.
      questionNe: ne[i]?.q ?? "",
      answerNe: ne[i]?.a ?? "",
      position: i,
      published: true,
    })),
  );

  done();
}

/**
 * Saving a new order.
 *
 * Takes the ids in the order they should appear and writes each one's
 * position as its index, in a single bulk write rather than one update
 * per row — ten round trips to reorder ten questions would make the
 * drag feel like a form submission.
 *
 * IDS NOT IN THE COLLECTION ARE IGNORED rather than rejected. The list
 * the browser is holding can be one question behind the database if
 * someone else has just deleted one, and failing the whole reorder
 * because of a row that no longer exists would lose the editor's work
 * for no benefit.
 */
export async function reorderFaqsAction(ids: string[]): Promise<FaqState> {
  await requireRole("EDITOR");

  if (!Array.isArray(ids) || ids.length === 0) return { ok: true };
  if (ids.length > 500) return { error: "Too many questions to reorder." };

  const clean = ids.filter(
    (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id),
  );
  if (clean.length === 0) return { error: "Nothing to reorder." };

  await connectDb();
  await Faq.bulkWrite(
    clean.map((id, index) => ({
      updateOne: { filter: { _id: id }, update: { $set: { position: index } } },
    })),
  );

  done();
  return { ok: true };
}
