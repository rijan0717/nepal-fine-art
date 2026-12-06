import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Catalogue models.
 *
 * Translatable fields keep the `<field>En` / `<field>Ne` convention from the
 * relational design. English is required and is the documented fallback;
 * Nepali is optional (proposal section 7). Paired fields are used rather than
 * a nested `{ en, ne }` object because slugs need unique indexes, and
 * indexing a nested path that may be absent is messier than indexing two
 * plain fields.
 */

const translatable = (required = false) => ({
  type: String,
  required,
  trim: true,
});

// ---------------------------------------------------------------------------
// Artist
// ---------------------------------------------------------------------------

const exhibitionSchema = new Schema(
  {
    titleEn: translatable(true),
    titleNe: translatable(),
    venue: { type: String, trim: true },
    descriptionEn: translatable(),
    descriptionNe: translatable(),
    startsAt: Date,
    endsAt: Date,
  },
  { _id: true },
);

const artistSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    nameEn: translatable(true),
    nameNe: translatable(),
    bioEn: translatable(),
    bioNe: translatable(),
    statementEn: translatable(),
    statementNe: translatable(),
    photoUrl: String,
    socialLinks: { type: Map, of: String },
    // Embedded: exhibitions are always read with the artist and never queried
    // on their own, which is exactly when embedding beats a separate
    // collection.
    exhibitions: [exhibitionSchema],
  },
  { timestamps: true },
);

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------

const seoFields = {
  seoTitleEn: translatable(),
  seoTitleNe: translatable(),
  seoDescEn: translatable(),
  seoDescNe: translatable(),
};

const categorySchema = new Schema(
  {
    slugEn: { type: String, required: true, unique: true, trim: true },
    slugNe: { type: String, required: true, unique: true, trim: true },
    nameEn: translatable(true),
    nameNe: translatable(),
    descriptionEn: translatable(),
    descriptionNe: translatable(),
    coverImageUrl: String,
    parent: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    position: { type: Number, default: 0 },
    ...seoFields,
  },
  { timestamps: true },
);

const themeSchema = new Schema(
  {
    slugEn: { type: String, required: true, unique: true, trim: true },
    slugNe: { type: String, required: true, unique: true, trim: true },
    nameEn: translatable(true),
    nameNe: translatable(),
    descriptionEn: translatable(),
    descriptionNe: translatable(),
    coverImageUrl: String,
    position: { type: Number, default: 0 },
    ...seoFields,
  },
  { timestamps: true },
);

const placeSchema = new Schema(
  {
    slugEn: { type: String, required: true, unique: true, trim: true },
    slugNe: { type: String, required: true, unique: true, trim: true },
    nameEn: translatable(true),
    nameNe: translatable(),
    descriptionEn: translatable(),
    descriptionNe: translatable(),
    province: { type: String, index: true },
    district: String,
    latitude: Number,
    longitude: Number,
    coverImageUrl: String,
  },
  { timestamps: true },
);

// ---------------------------------------------------------------------------
// Artwork
// ---------------------------------------------------------------------------

const artworkImageSchema = new Schema(
  {
    /**
     * Ties this row to the files on disk.
     *
     * Every rendition is named `<mediaId>.<ext>`, so deleting an image
     * needs no stored list of paths and a file on disk can always be traced
     * back to the artwork that owns it. Unguessable, so media URLs cannot be
     * walked to find unpublished work.
     */
    mediaId: { type: String, index: true },
    url: { type: String, required: true },
    /** Card and cart size. Serving the full rendition into a 96px box
     *  wastes most of the bytes on a connection that cannot spare them. */
    thumbUrl: String,
    /** Base path for the deep-zoom tile pyramid. The full-resolution master
     *  is never served directly (proposal section 13). */
    tileBaseUrl: String,
    blurDataUrl: String,
    width: Number,
    height: Number,

    /**
     * Where the subject of the photograph is, as a fraction of the frame.
     *
     * The site crops the same photograph to several shapes — a 3:4 card,
     * a 4:5 grid tile, a 96px cart thumbnail — and a centre crop decapitates
     * a portrait and cuts a horizon in half. These two numbers become the
     * CSS `object-position`, so every crop keeps the part that matters.
     *
     * Set automatically on upload from sharp's attention analysis, and
     * overridable by an editor who disagrees with it, which for artwork
     * they often will.
     */
    focalX: { type: Number, default: 0.5, min: 0, max: 1 },
    focalY: { type: Number, default: 0.5, min: 0, max: 1 },
    altEn: translatable(),
    altNe: translatable(),
    position: { type: Number, default: 0 },
  },
  { _id: true },
);

const artworkVariantSchema = new Schema(
  {
    labelEn: translatable(true),
    labelNe: translatable(),
    substrate: String,
    widthCm: Number,
    heightCm: Number,
    priceNpr: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 0, min: 0 },
    sku: String,
  },
  { _id: true },
);

export const ARTWORK_STATUSES = [
  "DRAFT",
  "AVAILABLE",
  "RESERVED",
  "SOLD",
  "ARCHIVED",
] as const;

export const PHYSICAL_LOCATIONS = [
  "STUDIO",
  "GALLERY",
  "FRAMER",
  "ON_LOAN",
  "SHIPPED",
] as const;

export const ARTWORK_ORIENTATIONS = [
  "AUTO",
  "PORTRAIT",
  "LANDSCAPE",
  "SQUARE",
] as const;

const artworkSchema = new Schema(
  {
    slugEn: { type: String, required: true, unique: true, trim: true },
    slugNe: { type: String, required: true, unique: true, trim: true },
    titleEn: translatable(true),
    titleNe: translatable(),
    storyEn: translatable(),
    storyNe: translatable(),
    mediumEn: translatable(),
    mediumNe: translatable(),

    artist: { type: Schema.Types.ObjectId, ref: "Artist", required: true },
    category: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    place: { type: Schema.Types.ObjectId, ref: "Place", default: null },
    themes: [{ type: Schema.Types.ObjectId, ref: "Theme" }],

    type: { type: String, enum: ["ORIGINAL", "PRINT"], default: "ORIGINAL" },
    status: { type: String, enum: ARTWORK_STATUSES, default: "DRAFT" },
    orientation: {
      type: String,
      enum: ARTWORK_ORIENTATIONS,
      default: "AUTO",
    },
    physicalLocation: {
      type: String,
      enum: PHYSICAL_LOCATIONS,
      default: "STUDIO",
    },

    widthCm: Number,
    heightCm: Number,
    depthCm: Number,
    year: Number,

    /** Null means price on request — the piece captures a lead instead of
     *  offering a direct purchase (proposal section 5.6). */
    priceNpr: { type: Number, default: null, min: 0 },
    quantity: { type: Number, default: 1, min: 0 },
    editionTotal: Number,

    palette: [String],
    sizeBand: { type: String, index: true },

    provenance: String,
    conditionReport: String,
    audioNarrationEnUrl: String,
    audioNarrationNeUrl: String,

    translationStatus: {
      type: String,
      enum: ["DRAFT", "TRANSLATED", "REVIEWED"],
      default: "DRAFT",
    },
    publishedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },

    images: [artworkImageSchema],
    variants: [artworkVariantSchema],

    ...seoFields,
  },
  { timestamps: true },
);

/**
 * An original is one of a kind, whatever the caller passes.
 *
 * In the relational design this was a CHECK constraint. Mongoose validators
 * run on `save()` and on `validate`, but NOT on `updateOne` or
 * `findOneAndUpdate` unless `runValidators` is set — so this is belt and
 * braces with the normalisation in the pre-save hook below, and callers that
 * use update operators must set the quantity correctly themselves.
 */
artworkSchema.pre("validate", function normaliseQuantity() {
  if (this.type === "ORIGINAL") this.quantity = 1;
});

artworkSchema.index({ status: 1, publishedAt: -1 });
artworkSchema.index({ artist: 1 });
artworkSchema.index({ themes: 1 });
artworkSchema.index({ category: 1 });
artworkSchema.index({ deletedAt: 1, publishedAt: 1 });
// Bilingual keyword search until a dedicated search engine is introduced.
artworkSchema.index({ titleEn: "text", titleNe: "text", storyEn: "text" });

export type ArtistDoc = InferSchemaType<typeof artistSchema>;
export type CategoryDoc = InferSchemaType<typeof categorySchema>;
export type ThemeDoc = InferSchemaType<typeof themeSchema>;
export type PlaceDoc = InferSchemaType<typeof placeSchema>;
export type ArtworkDoc = InferSchemaType<typeof artworkSchema>;

const mediaAssetSchema = new Schema(
  {
    mediaId: { type: String, required: true, unique: true, trim: true },
    url: { type: String, required: true, trim: true },
    thumbUrl: { type: String, default: null },
    blurDataUrl: { type: String, default: null },
    width: Number,
    height: Number,
    bytes: { type: Number, default: 0 },
    altEn: translatable(),
    altNe: translatable(),
    focalX: { type: Number, default: 0.5, min: 0, max: 1 },
    focalY: { type: Number, default: 0.5, min: 0, max: 1 },
    sourceMediaId: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

mediaAssetSchema.index({ createdAt: -1 });

export type MediaAssetDoc = InferSchemaType<typeof mediaAssetSchema>;

// `models.X ?? model(...)` because Next.js hot reload re-evaluates this
// module, and registering a model twice throws OverwriteModelError.
export const Artist: Model<ArtistDoc> =
  (models.Artist as Model<ArtistDoc>) ?? model<ArtistDoc>("Artist", artistSchema);
export const Category: Model<CategoryDoc> =
  (models.Category as Model<CategoryDoc>) ??
  model<CategoryDoc>("Category", categorySchema);
export const Theme: Model<ThemeDoc> =
  (models.Theme as Model<ThemeDoc>) ?? model<ThemeDoc>("Theme", themeSchema);
export const Place: Model<PlaceDoc> =
  (models.Place as Model<PlaceDoc>) ?? model<PlaceDoc>("Place", placeSchema);
export const Artwork: Model<ArtworkDoc> =
  (models.Artwork as Model<ArtworkDoc>) ??
  model<ArtworkDoc>("Artwork", artworkSchema);
export const MediaAsset: Model<MediaAssetDoc> =
  (models.MediaAsset as Model<MediaAssetDoc>) ??
  model<MediaAssetDoc>("MediaAsset", mediaAssetSchema);
