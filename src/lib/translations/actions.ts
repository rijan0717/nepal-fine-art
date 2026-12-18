"use server";

import { createHash } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb, AuditLog, TranslationSuggestion } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { ARTWORKS_TAG } from "@/lib/artworks/queries";
import { clientIp, consumeByIp, RULES } from "@/lib/security/rate-limit";
import {
  KINDS,
  fieldSpec,
  isTranslatableKind,
  modelFor,
  type TranslatableKind,
} from "./registry";
import { draftTranslation, machineTranslationEnabled } from "./machine";
import { targetLanguage } from "./languages";

/**
 * The translation workflow (proposal sections 6.4 and 7).
 *
 * Two audiences, two levels of trust:
 *
 *   - A TRANSLATOR may write Nepali copy and mark a record TRANSLATED. They
 *     may not mark it REVIEWED and they may not touch the English, which is
 *     the source text everything else falls back to.
 *   - An EDITOR may do both. REVIEWED is the gate section 6.4 asks for
 *     before Nepali copy is treated as checked, and it exists precisely so
 *     that writing a translation and approving it are not the same act.
 *
 * A reader's suggestion is never written into the record by the reader. It
 * is stored, and a translator applies it — see `acceptSuggestionAction`.
 */

export type TranslationState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

async function audit(
  actorId: string,
  action: string,
  kind: string,
  entityId: string,
  before: unknown,
  after: unknown,
) {
  await AuditLog.create({
    actor: actorId,
    action,
    entityType: kind,
    entityId,
    before: before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
    after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
  });
}

/**
 * Save the Nepali for one record.
 *
 * Only `<field>Ne` paths are written, and only for fields the registry
 * declares. The `$set` is built from the registry's own field list rather
 * than from the form's keys: a form that invents `role` or `priceNpr` gets
 * those keys ignored, because they are never looked for.
 */
export async function saveTranslationAction(
  _prev: TranslationState,
  formData: FormData,
): Promise<TranslationState> {
  const user = await requireRole("TRANSLATOR");

  const kind = formData.get("kind");
  const id = String(formData.get("id") ?? "");

  if (!isTranslatableKind(kind) || !/^[a-f0-9]{24}$/i.test(id)) {
    return { error: "That record cannot be translated." };
  }

  const spec = KINDS[kind];
  const model = modelFor(kind);

  await connectDb();
  const before = await model.findById(id).lean();
  if (!before) return { error: "That record no longer exists." };

  const set: Record<string, string | null> = {};
  for (const field of spec.fields) {
    const raw = formData.get(field.base);
    if (raw === null) continue; // Field not on this form at all.
    const value = String(raw).trim();
    set[`${field.base}Ne`] = value.length > 0 ? value : null;
  }

  // Marking it translated is the translator saying they are done, so it is
  // only set when every essential field now has Nepali in it. Anything less
  // and the record stays in the queue where it belongs.
  if (spec.hasStatus) {
    const complete = spec.fields
      .filter((f) => f.essential)
      .every((f) => {
        const english = ((before as any)[`${f.base}En`] ?? "").toString().trim();
        const nepali = (set[`${f.base}Ne`] ?? "").toString().trim();
        return english.length === 0 || nepali.length > 0;
      });

    const current = (before as any).translationStatus ?? "DRAFT";
    // A REVIEWED record edited again drops back to TRANSLATED: the review
    // approved the text that was there, not whatever replaces it.
    if (complete) set.translationStatus = "TRANSLATED";
    else if (current === "REVIEWED") set.translationStatus = "DRAFT";
  }

  const after = await model.findByIdAndUpdate(
    id,
    { $set: set },
    { returnDocument: "after" },
  );

  await audit(user.id, `${kind}.translate`, spec.label, id, before, after);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/translations");
  return { ok: "saved" };
}

/**
 * Mark a translation reviewed — the section 6.4 gate.
 *
 * EDITOR, not TRANSLATOR. The whole point of the status is that somebody
 * other than the person who wrote the Nepali has read it.
 */
export async function markReviewedAction(
  kind: string,
  id: string,
): Promise<void> {
  const user = await requireRole("EDITOR");

  if (!isTranslatableKind(kind) || !/^[a-f0-9]{24}$/i.test(id)) return;
  if (!KINDS[kind].hasStatus) return;

  await connectDb();
  const model = modelFor(kind);

  const before = await model.findById(id).lean();
  if (!before) return;

  const after = await model.findByIdAndUpdate(
    id,
    { $set: { translationStatus: "REVIEWED" } },
    { returnDocument: "after" },
  );

  await audit(user.id, `${kind}.translation.review`, kind, id, before, after);

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/translations");
}

// ---------------------------------------------------------------------------
// Suggest Nepali — public
// ---------------------------------------------------------------------------

const suggestionSchema = z.object({
  kind: z.string(),
  entityId: z.string().regex(/^[a-f0-9]{24}$/i, "Unknown record"),
  field: z.string().max(40),
  sourceText: z.string().max(4000).optional(),
  suggestion: z
    .string()
    .trim()
    .min(2, "Write the Nepali you would use")
    .max(4000, "That is longer than this field can hold"),
  name: z.string().trim().max(120).optional(),
  email: z
    .string()
    .trim()
    .max(200)
    .email("Enter a valid email address")
    .toLowerCase()
    .optional()
    .or(z.literal("")),
  // Honeypot, as on every other public form here.
  // Accepts anything on purpose. `max(0)` made the parse fail first, so the
  // branch below never ran and the refusal came back as a validation error
  // naming this field — which tells a bot exactly what caught it.
  website: z.string().optional(),
});

export type SuggestionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * A reader offers the Nepali for something they were shown in English.
 *
 * Unauthenticated, so: strict validation, a honeypot, and a rate limit. The
 * kind and field are checked against the registry, so a suggestion cannot
 * name a field that is not translatable content.
 *
 * The IP is stored as a hash rather than in the clear. It is only ever
 * needed to recognise a flood from one source, and that works just as well
 * against a hash — while a table of addresses next to what each person
 * wrote is personal data this gallery has no reason to hold.
 */
export async function suggestTranslationAction(
  _prev: SuggestionState,
  formData: FormData,
): Promise<SuggestionState> {
  const parsed = suggestionSchema.safeParse({
    kind: formData.get("kind"),
    entityId: formData.get("entityId"),
    field: formData.get("field"),
    sourceText: formData.get("sourceText") || undefined,
    suggestion: formData.get("suggestion"),
    name: formData.get("name") || undefined,
    email: formData.get("email") || undefined,
    website: formData.get("website") || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  // Honeypot filled: accept silently, so the bot does not learn it was
  // caught and start varying its behaviour.
  if (parsed.data.website) return { ok: true };

  const { kind, field } = parsed.data;
  if (!isTranslatableKind(kind) || !fieldSpec(kind as TranslatableKind, field)) {
    return { error: "That text cannot be suggested for." };
  }

  if ((await consumeByIp(RULES.publicForm)).limited) {
    return { error: "Too many suggestions just now. Please try again shortly." };
  }

  await connectDb();

  await TranslationSuggestion.create({
    kind,
    entityId: parsed.data.entityId,
    field,
    sourceText: parsed.data.sourceText,
    suggestion: parsed.data.suggestion,
    name: parsed.data.name,
    email: parsed.data.email || undefined,
    ipHash: createHash("sha256").update(await clientIp()).digest("hex"),
  });

  return { ok: true };
}

/**
 * Apply a suggestion to the record.
 *
 * The write goes through the same registry check as the editor: the field is
 * resolved from the registry, never from the stored string alone. A
 * suggestion row written before a field was removed from the registry is
 * refused rather than applied to a path that no longer means anything.
 */
export async function acceptSuggestionAction(
  suggestionId: string,
): Promise<void> {
  const user = await requireRole("TRANSLATOR");
  if (!/^[a-f0-9]{24}$/i.test(suggestionId)) return;

  await connectDb();

  const suggestion = await TranslationSuggestion.findOne({
    _id: suggestionId,
    status: "NEW",
  }).lean();
  if (!suggestion) return;

  const kind = (suggestion as any).kind;
  const field = (suggestion as any).field;
  if (!isTranslatableKind(kind) || !fieldSpec(kind, field)) return;

  const model = modelFor(kind);
  const entityId = (suggestion as any).entityId;

  const before = await model.findById(entityId).lean();
  if (!before) return;

  const after = await model.findByIdAndUpdate(
    entityId,
    { $set: { [`${field}Ne`]: (suggestion as any).suggestion } },
    { returnDocument: "after" },
  );

  await TranslationSuggestion.updateOne(
    { _id: suggestionId },
    { $set: { status: "ACCEPTED", reviewedBy: user.id, reviewedAt: new Date() } },
  );

  await audit(
    user.id,
    `${kind}.translation.suggestion.accept`,
    kind,
    String(entityId),
    before,
    after,
  );

  updateTag(ARTWORKS_TAG);
  revalidatePath("/admin/suggestions");
  revalidatePath("/admin/translations");
}

export async function rejectSuggestionAction(
  suggestionId: string,
): Promise<void> {
  const user = await requireRole("TRANSLATOR");
  if (!/^[a-f0-9]{24}$/i.test(suggestionId)) return;

  await connectDb();
  await TranslationSuggestion.updateOne(
    { _id: suggestionId, status: "NEW" },
    { $set: { status: "REJECTED", reviewedBy: user.id, reviewedAt: new Date() } },
  );

  revalidatePath("/admin/suggestions");
  revalidatePath("/admin/translations");
}

/**
 * A machine draft for one field.
 *
 * Returns the text; it does NOT write it. The translator reads it, edits it,
 * and saves it themselves — which is the whole arrangement in section 6.4,
 * and the reason this is not simply applied in the background. A translation
 * nobody read is not a translation, it is a liability in another language.
 *
 * TRANSLATOR and above, because it spends money or CPU on the gallery's
 * behalf and because an unauthenticated endpoint that forwards text to a
 * model is a resource somebody else will find a use for.
 */
export async function draftFieldAction(
  kind: string,
  field: string,
  source: string,
  languageCode: string,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  await requireRole("TRANSLATOR");

  if (!machineTranslationEnabled()) {
    return { ok: false, error: "No translation provider is configured." };
  }

  if (!isTranslatableKind(kind)) {
    return { ok: false, error: "That record cannot be translated." };
  }

  const spec = fieldSpec(kind, field);
  if (!spec) return { ok: false, error: "That field cannot be translated." };

  const target = targetLanguage(languageCode);
  if (!target) return { ok: false, error: "That language is not available." };

  // What the text IS, in words, so the model translates a caption as a
  // caption and a refund term as a refund term.
  const context = `the ${spec.label.toLowerCase()} of ${
    KINDS[kind].label.toLowerCase() === "artwork" ? "an artwork" : `a ${KINDS[kind].label.toLowerCase()}`
  } in an art gallery's catalogue`;

  const result = await draftTranslation(source, context, target);
  if (!result.ok) return { ok: false, error: result.error };

  return { ok: true, text: result.text };
}

/**
 * Removing a suggestion outright.
 *
 * Rejecting marks it REJECTED and keeps it, which is right for a
 * suggestion that was simply wrong — the record shows a translator looked
 * at it. This is for the other case: a suggestion that is abuse, or that
 * contains somebody's personal details, which the gallery cannot leave
 * sitting in a queue whatever its status says.
 */
export async function deleteSuggestionAction(
  suggestionId: string,
): Promise<void> {
  const user = await requireRole("TRANSLATOR");
  if (!/^[a-f0-9]{24}$/i.test(suggestionId)) return;

  await connectDb();
  const before = await TranslationSuggestion.findById(suggestionId).lean();
  if (!before) return;

  await TranslationSuggestion.deleteOne({ _id: suggestionId });

  await AuditLog.create({
    actor: user.id,
    action: "suggestion.delete",
    entityType: "TranslationSuggestion",
    entityId: suggestionId,
    before,
  });

  revalidatePath("/admin/suggestions");
  revalidatePath("/admin/translations");
}
