import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Journal, glossary and settings. */

const journalPostSchema = new Schema(
  {
    slugEn: { type: String, required: true, unique: true, trim: true },
    slugNe: { type: String, required: true, unique: true, trim: true },
    titleEn: { type: String, required: true, trim: true },
    titleNe: String,
    excerptEn: String,
    excerptNe: String,
    bodyEn: String,
    bodyNe: String,
    featuredImageUrl: String,
    tags: [String],
    seoTitleEn: String,
    seoTitleNe: String,
    seoDescEn: String,
    seoDescNe: String,
    translationStatus: {
      type: String,
      enum: ["DRAFT", "TRANSLATED", "REVIEWED"],
      default: "DRAFT",
    },
    scheduledAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

journalPostSchema.index({ publishedAt: -1 });

/** Short bilingual explanations of cultural terms, linked inline from
 *  stories (proposal section 6.3). */
const glossaryTermSchema = new Schema(
  {
    termEn: { type: String, required: true, unique: true, trim: true },
    termNe: String,
    definitionEn: { type: String, required: true },
    definitionNe: String,
  },
  { timestamps: true },
);

const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: Schema.Types.Mixed,
  },
  { timestamps: true },
);


// ---------------------------------------------------------------------------
// Translation suggestions
// ---------------------------------------------------------------------------

export const SUGGESTION_STATUSES = ["NEW", "ACCEPTED", "REJECTED"] as const;

/**
 * "Suggest Nepali" (proposal section 7).
 *
 * A reader who finds English text on a Nepali page can offer the Nepali for
 * it. The suggestion is NEVER written into the record by the person making
 * it: it lands here, and a translator or editor decides. Anything else would
 * be an unauthenticated write into the catalogue by way of a text box.
 *
 * `kind` and `field` are checked against the registry in
 * lib/translations/registry.ts before anything is accepted, so a suggestion
 * cannot name a field that is not translatable — or one, like passwordHash,
 * that is not content at all.
 */
const translationSuggestionSchema = new Schema(
  {
    kind: { type: String, required: true },
    entityId: { type: String, required: true, index: true },
    field: { type: String, required: true },

    /** What the visitor was shown, kept so a reviewer can see whether the
     *  suggestion still applies after the English has been rewritten. */
    sourceText: String,
    suggestion: { type: String, required: true },

    /** Both optional: a suggestion is worth having from someone who does
     *  not want to leave their name. */
    name: String,
    email: { type: String, lowercase: true, trim: true },

    status: { type: String, enum: SUGGESTION_STATUSES, default: "NEW" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },

    ipHash: String,
  },
  { timestamps: true },
);

translationSuggestionSchema.index({ status: 1, createdAt: -1 });
translationSuggestionSchema.index({ kind: 1, entityId: 1, field: 1 });

export type JournalPostDoc = InferSchemaType<typeof journalPostSchema>;
export type GlossaryTermDoc = InferSchemaType<typeof glossaryTermSchema>;
export type SettingDoc = InferSchemaType<typeof settingSchema>;
export type TranslationSuggestionDoc = InferSchemaType<
  typeof translationSuggestionSchema
>;

export const JournalPost: Model<JournalPostDoc> =
  (models.JournalPost as Model<JournalPostDoc>) ??
  model<JournalPostDoc>("JournalPost", journalPostSchema);
export const GlossaryTerm: Model<GlossaryTermDoc> =
  (models.GlossaryTerm as Model<GlossaryTermDoc>) ??
  model<GlossaryTermDoc>("GlossaryTerm", glossaryTermSchema);
export const Setting: Model<SettingDoc> =
  (models.Setting as Model<SettingDoc>) ?? model<SettingDoc>("Setting", settingSchema);
export const TranslationSuggestion: Model<TranslationSuggestionDoc> =
  (models.TranslationSuggestion as Model<TranslationSuggestionDoc>) ??
  model<TranslationSuggestionDoc>(
    "TranslationSuggestion",
    translationSuggestionSchema,
  );
