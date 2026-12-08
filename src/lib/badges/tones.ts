/**
 * The colours a badge may be.
 *
 * In its own file, away from the Mongoose schema that validates against
 * it, because the admin badge form and the pill that renders one are both
 * client components. Importing this from `db/models/catalogue` would pull
 * mongoose — and with it `fs`, `net`, `tls` and `dns` — into the browser
 * bundle, which is the failure a previous commit already had to undo once
 * ("keep mongoose out of the browser bundle").
 *
 * A fixed list rather than a free colour field: an editor choosing freely
 * produces a card carrying a red badge, a magenta one and a brown one.
 * These are the site's own palette tokens.
 */
export const BADGE_TONES = [
  "accent",
  "deep",
  "sold",
  "available",
  "ink",
] as const;

export type BadgeTone = (typeof BADGE_TONES)[number];
