import {
  Schema,
  model,
  models,
  type InferSchemaType,
  type Model,
} from "mongoose";
import {
  COMMISSION_KINDS,
  DEFAULT_COMMISSION_KIND,
} from "@/lib/commissions/kinds";

/**
 * Commissioned work — the pieces the artist made to order.
 *
 * ITS OWN COLLECTION, NOT AN ARTWORK. A commission is finished, delivered
 * and owned by somebody; it is never for sale, has no price, no stock and no
 * reservation. Modelling it as an Artwork with a flag would mean every
 * gallery query, every reservation path and every sitemap entry carrying a
 * condition to exclude it — and the first one that forgot would offer a
 * stranger's painting for sale.
 *
 * What it is instead is evidence: proof the artist takes commissions, and a
 * record of how each one came about. So the fields are the two questions a
 * prospective client actually asks — WHY it was made (the brief) and HOW it
 * was made (the process) — rather than medium and dimensions alone.
 *
 * Translatable fields keep the `<field>En` / `<field>Ne` convention, and the
 * whole model is registered in lib/translations/registry.ts so these appear
 * in the translation queue like everything else.
 */

const translatable = (required = false) => ({
  type: String,
  required,
  trim: true,
});

const commissionImageSchema = new Schema(
  {
    mediaId: { type: String, index: true },
    url: { type: String, required: true },
    thumbUrl: String,
    blurDataUrl: String,
    width: Number,
    height: Number,
    focalX: { type: Number, default: 0.5, min: 0, max: 1 },
    focalY: { type: Number, default: 0.5, min: 0, max: 1 },
    altEn: translatable(),
    altNe: translatable(),
    /** Set on the one image that is a photograph of the work in place —
     *  on the client's wall rather than in the studio. Shown last. */
    inSitu: { type: Boolean, default: false },
    position: { type: Number, default: 0 },
  },
  { _id: true },
);

const commissionWorkSchema = new Schema(
  {
    slugEn: { type: String, required: true, unique: true, trim: true },
    slugNe: { type: String, required: true, unique: true, trim: true },

    titleEn: translatable(true),
    titleNe: translatable(),
    summaryEn: translatable(),
    summaryNe: translatable(),

    /** Why it was made: who asked, what for, what they wanted from it. */
    briefEn: translatable(),
    briefNe: translatable(),
    /** How it was made: the decisions, the materials, what changed on the
     *  way and how long it took. */
    processEn: translatable(),
    processNe: translatable(),

    /**
     * What kind of commission it is — a mural, a portrait, a paubha.
     *
     * Indexed because the portfolio filters on it, and defaulted rather
     * than required so that adding this to a collection that already has
     * records cannot leave any of them unpublishable. See
     * lib/commissions/kinds.ts for why there are six.
     */
    kind: {
      type: String,
      enum: COMMISSION_KINDS,
      default: DEFAULT_COMMISSION_KIND,
      index: true,
    },

    mediumEn: translatable(),
    mediumNe: translatable(),
    widthCm: Number,
    heightCm: Number,
    year: Number,

    /**
     * How long it took, in weeks. The single most asked question about a
     * commission, and the one a portfolio usually leaves out.
     */
    weeksTaken: Number,

    /**
     * Shown as "for a private collection in Pokhara" unless the client has
     * agreed to be named. Default empty: a client's name is theirs to give.
     */
    clientCreditEn: translatable(),
    clientCreditNe: translatable(),

    place: { type: Schema.Types.ObjectId, ref: "Place", default: null },

    position: { type: Number, default: 0 },
    publishedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },

    images: [commissionImageSchema],

    seoTitleEn: translatable(),
    seoTitleNe: translatable(),
    seoDescEn: translatable(),
    seoDescNe: translatable(),
  },
  { timestamps: true },
);

commissionWorkSchema.index({ deletedAt: 1, publishedAt: -1 });
commissionWorkSchema.index({ position: 1 });

export type CommissionWorkDoc = InferSchemaType<typeof commissionWorkSchema>;

export const CommissionWork: Model<CommissionWorkDoc> =
  (models.CommissionWork as Model<CommissionWorkDoc>) ??
  model<CommissionWorkDoc>("CommissionWork", commissionWorkSchema);
