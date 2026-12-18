/**
 * What kind of custom work this is.
 *
 * The portfolio used to be one undifferentiated list, which answers the
 * wrong question. Somebody who wants a mural on a restaurant wall and
 * somebody who wants a pencil portrait of their grandmother are not
 * browsing for the same thing, and neither of them wants to scroll past
 * the other's work to find out whether the artist does theirs at all.
 *
 * SIX, AND NO MORE. A taxonomy earns its keep by being short enough to
 * read as a row of choices. Every extra kind splits the portfolio again
 * and leaves more of them with one piece in, which reads as "they have
 * barely done this" whatever the truth is. `OTHER` is what stops the list
 * growing: anything that does not fit goes there and is still findable.
 *
 * Codes here, labels in the message catalogues under `commissions.kinds`
 * — a label is user-facing text and belongs where a translator can reach
 * it, and the Nepali for these has NOT been reviewed by a Nepali speaker
 * (proposal section 6.4).
 *
 * `PAUBHA` is in the list because this is a Nepali gallery: a devotional
 * scroll is a distinct commission with its own iconographic rules, its
 * own timescale and its own buyer, and filing it under "painting" would
 * lose the one thing that makes it worth asking this artist for.
 */

export const COMMISSION_KINDS = [
  "CANVAS_PAINTING",
  "WALL_PAINTING",
  "PORTRAIT",
  "SKETCH",
  "PAUBHA",
  "OTHER",
] as const;

export type CommissionKind = (typeof COMMISSION_KINDS)[number];

/** What a record gets when nobody has said. Never a guess at the content. */
export const DEFAULT_COMMISSION_KIND: CommissionKind = "OTHER";

/**
 * A query value, or null.
 *
 * Case-folded, so `?kind=SKETCH` and `?kind=sketch` agree — the same rule
 * `parseSizeBand` follows for the catalogue, and for the same reason: a
 * link pasted from somewhere else should not quietly show nothing.
 * Anything unrecognised returns null, which the page reads as "no filter"
 * rather than "no results".
 */
export function parseCommissionKind(raw: unknown): CommissionKind | null {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  return (COMMISSION_KINDS as readonly string[]).includes(upper)
    ? (upper as CommissionKind)
    : null;
}

/** The key under `commissions.kinds` for a code. */
export function kindMessageKey(kind: CommissionKind): string {
  return kind;
}
