/**
 * Receipt limits, shared by the server and the upload form.
 *
 * Separate from `receipts.ts` for the same reason the media constants are
 * separate from the pipeline: that file is `server-only` and pulls in
 * sharp, which has no business in a browser bundle or in a test.
 */

export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

/**
 * What a buyer can actually send. HEIC is here, unlike in the artwork
 * pipeline, because a receipt is a phone screenshot and an iPhone produces
 * HEIC by default — and unlike an artwork, a receipt only has to be
 * readable by one person, so it is stored as-sent if sharp cannot decode
 * it. SVG and HTML are absent deliberately: both are script containers and
 * neither is ever a bank slip.
 */
export const ACCEPTED_RECEIPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
] as const;
