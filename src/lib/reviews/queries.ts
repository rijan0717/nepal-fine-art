import "server-only";
import { cacheTag, cacheLife } from "next/cache";
import { Types } from "mongoose";
import { connectDb, Review } from "@/lib/db";

/**
 * Reading reviews.
 *
 * Only APPROVED rows leave this file. Nothing here takes a status
 * parameter on purpose: a public query that can be asked for pending
 * reviews is one typo away from publishing an unmoderated one, and the
 * admin reads the collection directly.
 */

export const REVIEWS_TAG = "reviews";

export type PublicReview = {
  id: string;
  rating: number;
  body: string;
  /** First name only. A review is not a reason to publish a full name. */
  author: string;
  createdAt: string;
};

export type ReviewSummary = {
  /** Rounded to one decimal, as it is displayed. Null when there are none. */
  average: number | null;
  count: number;
  /** How many of each rating, 1 to 5, for the distribution bars. */
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function listReviews(artworkId: string): Promise<PublicReview[]> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Review.find({
    artwork: artworkId,
    status: "APPROVED",
    // PRODUCT or BOTH. A review placed NOWHERE is approved text the
    // gallery has chosen not to surface, and this is the page it would
    // otherwise surface on.
    placement: { $in: ["PRODUCT", "BOTH"] },
  })
    .select("rating body author createdAt")
    .populate("author", "name")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    rating: doc.rating,
    body: doc.body ?? "",
    author: String(doc.author?.name ?? "").split(" ")[0] || "A visitor",
    // Serialised here: a Date crossing into a client component is not
    // serialisable, and formatting it server-side would freeze it in one
    // locale.
    createdAt: new Date(doc.createdAt).toISOString(),
  }));
}

/**
 * The average and the spread.
 *
 * Aggregated in the database rather than by counting the list above:
 * the list is capped at fifty and the average must be of all of them.
 */
export async function reviewSummary(artworkId: string): Promise<ReviewSummary> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");

  await connectDb();
  const rows = await Review.aggregate([
    // An aggregation does not cast strings to ObjectIds the way `find`
    // does, so the id is cast here or the pipeline matches nothing.
    {
      $match: {
        artwork: new Types.ObjectId(artworkId),
        status: "APPROVED",
        placement: { $in: ["PRODUCT", "BOTH"] },
      },
    },
    { $group: { _id: "$rating", n: { $sum: 1 } } },
  ]);

  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let total = 0;
  let count = 0;

  for (const row of rows) {
    const rating = Number(row._id);
    if (rating < 1 || rating > 5) continue;
    distribution[rating as 1 | 2 | 3 | 4 | 5] = row.n;
    total += rating * row.n;
    count += row.n;
  }

  return {
    average: count > 0 ? Math.round((total / count) * 10) / 10 : null,
    count,
    distribution,
  };
}

export type HomeReview = PublicReview & {
  /** The piece it is about, so the home page can link to it. */
  artwork: { title: string; slugEn: string; slugNe: string } | null;
};

/**
 * Reviews good enough for the front page.
 *
 * Only `placement: "BOTH"`, which four- and five-star reviews get
 * automatically and an editor can grant or withdraw. Capped at twelve:
 * the home page shows these in a slider, and a slider nobody reaches the
 * end of is a slider with too much in it.
 */
export async function listHomeReviews(limit = 12): Promise<HomeReview[]> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Review.find({ status: "APPROVED", placement: "BOTH" })
    .select("rating body author artwork createdAt")
    .populate("author", "name")
    .populate("artwork", "titleEn titleNe slugEn slugNe")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    rating: doc.rating,
    body: doc.body ?? "",
    author: String(doc.author?.name ?? "").split(" ")[0] || "A visitor",
    createdAt: new Date(doc.createdAt).toISOString(),
    // A piece deleted since the review was written leaves the review
    // standing but unlinked, rather than breaking the whole query.
    artwork: doc.artwork
      ? {
          title: doc.artwork.titleEn ?? "",
          slugEn: doc.artwork.slugEn ?? "",
          slugNe: doc.artwork.slugNe ?? "",
        }
      : null,
  }));
}

export type AdminReview = {
  id: string;
  rating: number;
  body: string;
  author: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  placement: "NONE" | "PRODUCT" | "BOTH";
  createdAt: string;
  artwork: { id: string; title: string } | null;
};

/**
 * The moderation queue.
 *
 * NOT cached, and deliberately so: an editor who approves a review and
 * sees the old list is an editor who approves it again. Every other read
 * in this file is a public one that can be minutes stale; this one
 * cannot be stale at all.
 */
export async function listReviewsForAdmin(
  status: "PENDING" | "APPROVED" | "REJECTED",
): Promise<AdminReview[]> {
  await connectDb();
  const docs = await Review.find({ status })
    .select("rating body author artwork status placement createdAt")
    .populate("author", "name email")
    .populate("artwork", "titleEn")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    rating: doc.rating,
    body: doc.body ?? "",
    // The full name here, unlike the public views: an editor deciding
    // whether to publish something needs to know who wrote it.
    author: String(doc.author?.name ?? "Unknown"),
    status: doc.status,
    placement: doc.placement ?? "NONE",
    createdAt: new Date(doc.createdAt).toISOString(),
    artwork: doc.artwork
      ? { id: String(doc.artwork._id), title: doc.artwork.titleEn ?? "" }
      : null,
  }));
}

/** How many are waiting, for the sidebar badge. */
export async function pendingReviewCount(): Promise<number> {
  await connectDb();
  return Review.countDocuments({ status: "PENDING" });
}
