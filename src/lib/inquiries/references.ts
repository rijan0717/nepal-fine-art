import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { getStorage } from "@/lib/media/storage";

/**
 * Reference photographs attached to a commission brief.
 *
 * These are NOT artwork. A reference is a photograph of the client's own
 * wall, a room they want the piece to sit in, a child whose portrait they
 * are asking for, or a family heirloom. So it is treated like a payment
 * receipt rather than like a gallery image:
 *
 *   - stored OUTSIDE the web root, with no URL that reaches it;
 *   - readable only through an admin-guarded route;
 *   - re-encoded through sharp, which decodes the file before trusting the
 *     type the browser claimed and drops every EXIF tag — including the
 *     GPS coordinates of somebody's home, which is exactly what a phone
 *     photograph of a living room carries.
 *
 * Anything that cannot be decoded as an image is refused rather than stored
 * as-sent. A commission brief has no reason to carry a PDF, and accepting
 * arbitrary bytes from an unauthenticated form is how a storage directory
 * becomes a file drop.
 */

export const COMMISSION_REFERENCE_NAMESPACE = "commission-references";

export const MAX_REFERENCE_BYTES = 10 * 1024 * 1024;

const ACCEPTED = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/tiff",
] as const;

/**
 * Stores one reference and returns its key, or null if it could not be
 * used. Null is deliberately not an error the visitor sees: the brief is
 * the thing being sent, and losing a blurry photograph must not lose the
 * words that came with it. The admin screen says how many were attached.
 */
export async function storeCommissionReference(
  file: File,
): Promise<string | null> {
  if (file.size === 0 || file.size > MAX_REFERENCE_BYTES) return null;
  if (!(ACCEPTED as readonly string[]).includes(file.type)) return null;

  try {
    const input = Buffer.from(await file.arrayBuffer());

    // Decode before trusting, and cap the dimensions: a reference only has
    // to be legible to one person reading a brief.
    const jpeg = await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();

    const key = `${randomBytes(12).toString("hex")}.jpg`;
    await getStorage().putPrivate(COMMISSION_REFERENCE_NAMESPACE, key, jpeg);
    return key;
  } catch {
    return null;
  }
}

export async function readCommissionReference(
  key: string,
): Promise<Buffer | null> {
  // The key is generated here — 24 hex characters and an extension. Anything
  // else never reaches the filesystem.
  if (!/^[0-9a-f]{24}\.jpg$/.test(key)) return null;
  return getStorage().getPrivate(COMMISSION_REFERENCE_NAMESPACE, key);
}
