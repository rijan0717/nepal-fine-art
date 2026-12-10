"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb, AuditLog, Review } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { autoPlacement } from "./placement";
import { REVIEWS_TAG } from "./queries";

/**
 * Leaving a review.
 *
 * ACCOUNT REQUIRED, AND CHECKED HERE. The form is hidden from signed-out
 * visitors and the modal explains why, but neither of those is a control
 * — a server action is a public HTTP endpoint and the only thing that
 * actually requires an account is this function refusing without one.
 *
 * PUBLICATION IS AUTOMATIC ABOVE THREE STARS. Four and five publish to
 * the home page and the product page; three to the product page; two
 * and one are held for an editor. The rules live in placement.ts, and
 * the response below tells the reviewer which of those happened rather
 * than saying "thank you" and leaving them to guess.
 *
 * ONE PER PERSON PER PIECE, by upsert. Someone revisiting a painting
 * they rated a year ago is changing their mind, not writing a second
 * review — and an edited review goes back to PENDING, because the point
 * of moderation is defeated by letting approved text be rewritten.
 */

export type ReviewState = {
  ok?: boolean;
  /** True when the review went live immediately, false when it is held.
   *  Only meaningful alongside `ok`. */
  published?: boolean;
  /** Set when the caller is not signed in, so the UI can open the modal. */
  needsAccount?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const schema = z.object({
  artworkId: z.string().trim().min(1),
  rating: z.coerce
    .number()
    .int("Choose a rating")
    .min(1, "Choose a rating")
    .max(5, "Choose a rating"),
  body: z.string().trim().max(2000, "Keep it under 2000 characters").optional(),
});

const moderationSchema = z.object({
  reviewId: z.string().trim().min(1),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  placement: z.enum(["NONE", "PRODUCT", "BOTH"]),
});

export async function submitReviewAction(
  _state: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) {
    // Not an error the form should render as a field problem: the UI
    // opens the "create an account" modal on this flag.
    return { needsAccount: true };
  }

  const parsed = schema.safeParse({
    artworkId: formData.get("artworkId"),
    rating: formData.get("rating"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return {
      error: "Please check the fields below.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<
        string,
        string[]
      >,
    };
  }

  const { artworkId, rating, body } = parsed.data;
  const decision = autoPlacement(rating);

  try {
    await connectDb();
    await Review.findOneAndUpdate(
      { artwork: artworkId, author: user.id },
      {
        $set: {
          rating,
          body: body ?? "",
          // The automatic decision applies to an edit as well as to a
          // first submission: someone who drops five stars to two has
          // written a different review, and it goes back into the queue.
          // An editor's override is deliberately overwritten here — the
          // text it applied to no longer exists.
          status: decision.status,
          placement: decision.placement,
          moderatedAt: null,
          moderatedBy: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  } catch {
    // A duplicate-key race between two tabs lands here, as does a
    // database that is down. Neither is the reviewer's problem to parse.
    return { error: "That could not be saved. Please try again." };
  }

  updateTag(REVIEWS_TAG);

  return { ok: true, published: decision.status === "APPROVED" };
}

/**
 * An editor's decision about one review.
 *
 * Separate from the submission action above, and guarded by role rather
 * than by "is signed in": publishing someone else's words under the
 * gallery's name is an editor's job. The automatic rules put a review
 * somewhere sensible; this is how a person overrides that, in both
 * directions — a held two-star review can be published, and a gushing
 * five-star one can be taken off the home page.
 */
export async function moderateReviewAction(formData: FormData): Promise<void> {
  const editor = await requireRole("EDITOR");

  const parsed = moderationSchema.safeParse({
    reviewId: formData.get("reviewId"),
    status: formData.get("status"),
    placement: formData.get("placement"),
  });

  if (!parsed.success) return;

  const { reviewId, status, placement } = parsed.data;

  await connectDb();
  await Review.findByIdAndUpdate(reviewId, {
    $set: {
      status,
      // A review that is not approved is shown nowhere, whatever the
      // placement said. Letting those two disagree is how a rejected
      // review ends up on the home page.
      placement: status === "APPROVED" ? placement : "NONE",
      moderatedAt: new Date(),
      moderatedBy: editor.id,
    },
  });

  updateTag(REVIEWS_TAG);
  revalidatePath("/admin/reviews");
}

/**
 * Removing a review outright.
 *
 * Moderation hides a review; this removes it. The two are not the same
 * thing and both are needed: a rejected review stays on file as the record
 * of a decision, but a review containing a phone number, an abusive
 * paragraph or someone's address has to actually go.
 *
 * The whole document goes into the audit entry before it is deleted, so an
 * accidental removal can still be reconstructed by an administrator. That
 * is the only copy left, which is the point of recording it.
 */
export async function deleteReviewAction(reviewId: string): Promise<void> {
  const editor = await requireRole("EDITOR");
  if (!/^[a-f0-9]{24}$/i.test(reviewId)) return;

  await connectDb();
  const review = await Review.findById(reviewId).lean();
  if (!review) return;

  await Review.deleteOne({ _id: reviewId });

  await AuditLog.create({
    actor: editor.id,
    action: "review.delete",
    entityType: "Review",
    entityId: reviewId,
    before: review,
  });

  updateTag(REVIEWS_TAG);
  revalidatePath("/admin/reviews");
}
