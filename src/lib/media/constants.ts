/**
 * Media limits, shared by the server pipeline and the admin UI.
 *
 * Separate from `process.ts` because that file is `server-only` — it loads
 * sharp, which has no business in a browser bundle. The upload form needs
 * to state the same numbers the server enforces, and stating them twice is
 * how the two drift apart.
 */

/**
 * Longest edge of any derivative, in pixels.
 *
 * This is the line that actually protects the artwork. Everything in
 * `protected-image.tsx` is a deterrent; this is what means a copied file
 * cannot be printed at any useful size. Raising it weakens the protection
 * — it is a business decision, not a tuning knob.
 */
export const MAX_EDGE = 1600;

/** Thumbnail edge, for cards and the cart. */
export const THUMB_EDGE = 600;

/** Anything larger is refused before it is decoded. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** What a photographer actually sends. HEIC is deliberately absent: sharp
 *  needs libheif, which is not present in most base images, and a confusing
 *  runtime failure is worse than an upfront "convert this first". */
export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/tiff",
] as const;
