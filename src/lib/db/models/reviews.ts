import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * A visitor's rating of one piece.
 *
 * WHY REVIEWS ARE MODERATED BY DEFAULT. Everything here is published
 * under the gallery's name beside an artist's work. An unmoderated box
 * on an art site collects spam links within a week, and the first time
 * an abusive line appears under a painting it is the gallery's problem,
 * not the reviewer's. `status` starts PENDING and only an approved
 * review is ever read by the public queries.
 *
 * WHY ONE REVIEW PER PERSON PER PIECE. The compound unique index below
 * is the enforcement, not a check in the action: two tabs submitting at
 * once will both pass a "has this person reviewed?" read and only the
 * index stops the second write. Editing an existing review updates that
 * row rather than adding another.
 *
 * ACCOUNT REQUIRED. The reviewer is a `User` reference and cannot be
 * null. The gallery sells to guests deliberately, but an anonymous
 * rating is worth nothing and costs moderation time — so this is the one
 * place an account is genuinely needed, and the UI says so rather than
 * failing the submission.
 */
const reviewSchema = new Schema(
  {
    artwork: { type: Schema.Types.ObjectId, ref: "Artwork", required: true },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // Whole stars only. Half stars invite an precision no one reading a
    // gallery page wants to parse.
    rating: { type: Number, required: true, min: 1, max: 5 },
    // Optional: a rating on its own is a legitimate review, and demanding
    // prose is how a five-star rating becomes "Good." twenty times.
    body: { type: String, trim: true, maxlength: 2000, default: "" },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
      index: true,
    },
    /**
     * Where an approved review is shown.
     *
     * NONE is not "rejected" — it is approved text the gallery has
     * chosen not to surface anywhere, which is a different decision and
     * worth being able to make without deleting someone's words.
     *
     * Set automatically on submission from the rating (see
     * lib/reviews/placement.ts) and overridable by an editor, which is
     * the whole reason it is a stored field rather than derived from
     * the rating at read time: the automatic choice is a starting
     * point, not a rule the gallery cannot escape.
     */
    placement: {
      type: String,
      enum: ["NONE", "PRODUCT", "BOTH"],
      default: "NONE",
      index: true,
    },
    moderatedAt: { type: Date, default: null },
    moderatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

// One per person per piece, enforced by the database.
reviewSchema.index({ artwork: 1, author: 1 }, { unique: true });
// The public read: approved reviews for one piece, newest first.
reviewSchema.index({ artwork: 1, status: 1, createdAt: -1 });

export type ReviewDoc = InferSchemaType<typeof reviewSchema>;

export const Review: Model<ReviewDoc> =
  (models.Review as Model<ReviewDoc>) ?? model<ReviewDoc>("Review", reviewSchema);
