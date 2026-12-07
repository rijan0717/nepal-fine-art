import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * One frequently asked question, in both languages.
 *
 * WHY IT IS IN THE DATABASE NOW. The answers lived in a constant in the
 * FAQ page, with a note saying they would move once the admin content
 * editor covered them. This is that move. They are the content most
 * likely to be quoted verbatim by a search or answer engine, which
 * makes "wait for a deploy to fix a wrong shipping answer" the wrong
 * publishing model for them.
 *
 * BOTH LANGUAGES ARE SEPARATE FIELDS, matching every other translatable
 * record here: an English-only question is publishable and shows the
 * English on the Nepali page, which is better than hiding the answer.
 *
 * `position` rather than relying on insertion order, because the order
 * of an FAQ is editorial — "are these original?" belongs first however
 * late it was written.
 */
const faqSchema = new Schema(
  {
    questionEn: { type: String, required: true, trim: true, maxlength: 300 },
    questionNe: { type: String, trim: true, maxlength: 300, default: "" },
    answerEn: { type: String, required: true, trim: true, maxlength: 4000 },
    answerNe: { type: String, trim: true, maxlength: 4000, default: "" },
    position: { type: Number, default: 0, index: true },
    published: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

// The public read: published questions in editorial order.
faqSchema.index({ published: 1, position: 1 });

export type FaqDoc = InferSchemaType<typeof faqSchema>;

export const Faq: Model<FaqDoc> =
  (models.Faq as Model<FaqDoc>) ?? model<FaqDoc>("Faq", faqSchema);
