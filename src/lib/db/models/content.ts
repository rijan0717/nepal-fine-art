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

export type JournalPostDoc = InferSchemaType<typeof journalPostSchema>;
export type GlossaryTermDoc = InferSchemaType<typeof glossaryTermSchema>;
export type SettingDoc = InferSchemaType<typeof settingSchema>;

export const JournalPost: Model<JournalPostDoc> =
  (models.JournalPost as Model<JournalPostDoc>) ??
  model<JournalPostDoc>("JournalPost", journalPostSchema);
export const GlossaryTerm: Model<GlossaryTermDoc> =
  (models.GlossaryTerm as Model<GlossaryTermDoc>) ??
  model<GlossaryTermDoc>("GlossaryTerm", glossaryTermSchema);
export const Setting: Model<SettingDoc> =
  (models.Setting as Model<SettingDoc>) ?? model<SettingDoc>("Setting", settingSchema);
