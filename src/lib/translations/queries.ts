import "server-only";
import { connectDb, TranslationSuggestion } from "@/lib/db";
import {
  KINDS,
  TRANSLATABLE_KINDS,
  modelFor,
  titleFieldFor,
  type TranslatableKind,
} from "./registry";

/**
 * Reads for the translation workflow.
 *
 * Never cached. These are admin screens that have to show the state as it
 * is this second — a translator who saves a record and sees it still in the
 * queue will save it again.
 */

export type QueueRow = {
  kind: TranslatableKind;
  id: string;
  /** The English, which is what a translator reads to find their place. */
  title: string;
  /** Base names still empty in Nepali. */
  missing: string[];
  /** Base names that are essential and still empty. */
  missingEssential: string[];
  status: "DRAFT" | "TRANSLATED" | "REVIEWED" | null;
  /** Suggestions waiting on this record. */
  suggestions: number;
};

export type QueueGroup = {
  kind: TranslatableKind;
  label: string;
  rows: QueueRow[];
  /** Records of this kind with nothing missing — shown as a count, not a
   *  list. A finished queue should be short, not long. */
  complete: number;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function listTranslationQueue(): Promise<QueueGroup[]> {
  await connectDb();

  const pending = await TranslationSuggestion.aggregate<{
    _id: { kind: string; entityId: string };
    n: number;
  }>([
    { $match: { status: "NEW" } },
    { $group: { _id: { kind: "$kind", entityId: "$entityId" }, n: { $sum: 1 } } },
  ]);

  const suggestionCounts = new Map(
    pending.map((row) => [`${row._id.kind}:${row._id.entityId}`, row.n]),
  );

  const groups: QueueGroup[] = [];

  for (const kind of TRANSLATABLE_KINDS) {
    const spec = KINDS[kind];
    const model = modelFor(kind);
    const titleField = titleFieldFor(kind);

    // Artworks that have been deleted are not worth translating. The other
    // kinds have no soft delete.
    const where =
      kind === "artwork" || kind === "commission" ? { deletedAt: null } : {};

    const docs = await model
      .find(where as any)
      .sort({ updatedAt: -1 })
      .limit(500)
      .lean();

    const rows: QueueRow[] = [];
    let complete = 0;

    for (const doc of docs as any[]) {
      const missing = spec.fields
        .filter((field) => {
          const english = (doc[`${field.base}En`] ?? "").toString().trim();
          const nepali = (doc[`${field.base}Ne`] ?? "").toString().trim();
          // Nothing to translate is not the same as something untranslated:
          // an empty English SEO description is not a gap.
          return english.length > 0 && nepali.length === 0;
        })
        .map((field) => field.base);

      const suggestions = suggestionCounts.get(`${kind}:${String(doc._id)}`) ?? 0;

      if (missing.length === 0 && suggestions === 0) {
        complete += 1;
        continue;
      }

      rows.push({
        kind,
        id: String(doc._id),
        title: doc[`${titleField}En`] ?? "(untitled)",
        missing,
        missingEssential: missing.filter(
          (base) => spec.fields.find((f) => f.base === base)?.essential,
        ),
        status: spec.hasStatus ? (doc.translationStatus ?? "DRAFT") : null,
        suggestions,
      });
    }

    groups.push({ kind, label: spec.labelPlural, rows, complete });
  }

  return groups;
}

export type TranslationRecord = {
  kind: TranslatableKind;
  id: string;
  title: string;
  status: "DRAFT" | "TRANSLATED" | "REVIEWED" | null;
  fields: {
    base: string;
    label: string;
    multiline: boolean;
    english: string;
    nepali: string;
    /** Suggestions from readers for this field, newest first. */
    suggestions: { id: string; text: string; name: string | null; at: Date }[];
  }[];
};

export async function getTranslationRecord(
  kind: TranslatableKind,
  id: string,
): Promise<TranslationRecord | null> {
  await connectDb();

  const model = modelFor(kind);
  const doc = (await model.findById(id).lean()) as any;
  if (!doc) return null;

  const spec = KINDS[kind];

  const suggestions = await TranslationSuggestion.find({
    kind,
    entityId: id,
    status: "NEW",
  })
    .sort({ createdAt: -1 })
    .lean();

  return {
    kind,
    id,
    title: doc[`${titleFieldFor(kind)}En`] ?? "(untitled)",
    status: spec.hasStatus ? (doc.translationStatus ?? "DRAFT") : null,
    fields: spec.fields.map((field) => ({
      base: field.base,
      label: field.label,
      multiline: Boolean(field.multiline),
      english: (doc[`${field.base}En`] ?? "").toString(),
      nepali: (doc[`${field.base}Ne`] ?? "").toString(),
      suggestions: suggestions
        .filter((s: any) => s.field === field.base)
        .map((s: any) => ({
          id: String(s._id),
          text: s.suggestion,
          name: s.name ?? null,
          at: new Date(s.createdAt),
        })),
    })),
  };
}

export type SuggestionRow = {
  id: string;
  kind: string;
  entityId: string;
  field: string;
  sourceText: string | null;
  suggestion: string;
  name: string | null;
  email: string | null;
  status: "NEW" | "ACCEPTED" | "REJECTED";
  createdAt: Date;
};

export async function listSuggestions(
  status: "NEW" | "ACCEPTED" | "REJECTED" = "NEW",
): Promise<SuggestionRow[]> {
  await connectDb();

  const rows = await TranslationSuggestion.find({ status })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return (rows as any[]).map((row) => ({
    id: String(row._id),
    kind: row.kind,
    entityId: row.entityId,
    field: row.field,
    sourceText: row.sourceText ?? null,
    suggestion: row.suggestion,
    name: row.name ?? null,
    email: row.email ?? null,
    status: row.status,
    createdAt: new Date(row.createdAt),
  }));
}

export async function countNewSuggestions(): Promise<number> {
  await connectDb();
  return TranslationSuggestion.countDocuments({ status: "NEW" });
}

/** How many records still have an essential Nepali field empty. Drives the
 *  sidebar badge and the dashboard's "needs Nepali" line. */
export async function countNeedingTranslation(): Promise<number> {
  const groups = await listTranslationQueue();
  return groups.reduce(
    (total, group) =>
      total + group.rows.filter((r) => r.missingEssential.length > 0).length,
    0,
  );
}
