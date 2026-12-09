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
export const MAX_EDGE = 1400;

/** Thumbnail edge, for cards and the cart. */
export const THUMB_EDGE = 520;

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

/**
 * Narration limits.
 *
 * A narration is a few minutes of speech, which is about 5MB at a sensible
 * bitrate; 20MB leaves room for a generous export without letting someone
 * upload an uncompressed master that every visitor then has to download.
 */
export const MAX_AUDIO_UPLOAD_BYTES = 20 * 1024 * 1024;

/**
 * What a phone or a recorder actually produces, narrowed to what browsers
 * can all play. The file is stored and served as it arrives — there is no
 * transcoding step — so an exotic container here becomes a visitor who
 * cannot hear anything, with nothing in the UI to explain why.
 */
export const ACCEPTED_AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
] as const;
