/**
 * Where a review goes, and whether anyone sees it.
 *
 * Pure, and not `server-only`: the admin screen renders the same words
 * to explain why a row landed where it did, and the rules are easier to
 * trust when both sides read them from one file.
 *
 * THE RULES, as the gallery asked for them:
 *
 *   5 and 4 stars → published, product page AND home page
 *   3 stars       → published, product page only
 *   2 and 1 star  → held for an editor, shown nowhere until they say so
 *
 * WHY THE LOW ONES ARE HELD RATHER THAN HIDDEN. A gallery that publishes
 * only its four- and five-star reviews has a wall of praise nobody
 * believes. Holding a two-star review is a decision to READ it first —
 * it may be a fair criticism worth publishing, or it may be abuse. What
 * this must not become is an automatic filter that quietly deletes every
 * unflattering word, and the admin screen says so.
 *
 * None of this is a security boundary. It decides placement; whether a
 * person may write a review at all is settled by the action.
 */

export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ReviewPlacement = "NONE" | "PRODUCT" | "BOTH";

/** The rating at or above which a review publishes to the home page. */
export const HOME_THRESHOLD = 4;
/** The rating at or above which a review publishes to the product page. */
export const PRODUCT_THRESHOLD = 3;

export type AutoDecision = {
  status: ReviewStatus;
  placement: ReviewPlacement;
};

export function autoPlacement(rating: number): AutoDecision {
  if (rating >= HOME_THRESHOLD) return { status: "APPROVED", placement: "BOTH" };
  if (rating >= PRODUCT_THRESHOLD) {
    return { status: "APPROVED", placement: "PRODUCT" };
  }
  return { status: "PENDING", placement: "NONE" };
}

/** How the automatic decision reads on the admin screen. */
export function explainAuto(rating: number): string {
  if (rating >= HOME_THRESHOLD) {
    return `${rating} stars — published to the home page and the product page automatically.`;
  }
  if (rating >= PRODUCT_THRESHOLD) {
    return `${rating} stars — published to the product page automatically.`;
  }
  return `${rating} star${rating === 1 ? "" : "s"} — held for review. Nothing below ${PRODUCT_THRESHOLD} publishes on its own.`;
}

export const PLACEMENT_LABELS: Record<ReviewPlacement, string> = {
  NONE: "Nowhere",
  PRODUCT: "Product page only",
  BOTH: "Home page and product page",
};
