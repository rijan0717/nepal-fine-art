import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { ACCEPTED_TYPES, MAX_EDGE, MAX_UPLOAD_BYTES, THUMB_EDGE } from "./constants";
import { computePixelCrop, type NormalizedCrop } from "./crop";

export { ACCEPTED_TYPES, MAX_EDGE, MAX_UPLOAD_BYTES, THUMB_EDGE };
export { extractPalette };
import { extractPalette } from "./extract-palette";
import type { ColourFamily } from "./palette";

/**
 * Turning a photographer's file into what the site serves.
 *
 * The single most important line in this file is MAX_EDGE. Everything in
 * `protected-image.tsx` is a deterrent that a determined person walks
 * around in seconds; this is the part that actually protects the work. A
 * 1600px file looks excellent on any screen and will not print a 90cm
 * canvas at anything but an obviously poor quality. The master is kept, out
 * of the web root, so a genuine licensing request can still be fulfilled.
 *
 * Also done here, and easy to forget:
 *
 *   - **EXIF is stripped.** A photograph taken on a phone in the artist's
 *     home carries its GPS coordinates. Publishing that is a privacy
 *     failure, and it is the default unless something removes it.
 *   - **The image is decoded before it is trusted.** A file claiming to be
 *     a JPEG is only a JPEG if a decoder agrees; this is what stops a
 *     polyglot file being written into a public directory.
 */

export type ProcessedRendition = {
  /** Storage key, including extension. */
  key: string;
  contentType: string;
  width: number;
  height: number;
  data: Buffer;
};

export type ProcessedImage = {
  /** The id the renditions share, and the artwork image's own id. */
  id: string;
  width: number;
  height: number;
  bytes: number;
  /** Where the subject is, as a fraction of the frame. See `findFocalPoint`. */
  focalX: number;
  focalY: number;
  /** Tiny inline placeholder, for `blurDataURL`. */
  blurDataUrl: string;
  /** Colour families covering the image. See `palette.ts`. */
  palette: ColourFamily[];
  renditions: ProcessedRendition[];
  master: { key: string; data: Buffer };
};

export type ProcessFailure = { ok: false; error: string };
export type ProcessSuccess = { ok: true; image: ProcessedImage };

/**
 * A short, unguessable id.
 *
 * Not sequential, and not derived from the filename. A predictable media URL
 * lets someone walk the catalogue — including pieces that are not published
 * yet — simply by incrementing a number.
 */
function mediaId(): string {
  return randomBytes(9).toString("base64url");
}

/** Watermark text, drawn as an SVG overlay. Off unless configured, because
 *  an unwanted watermark on every image is worse than none. */
function watermarkSvg(width: number, height: number, text: string): Buffer {
  // Sized relative to the image so it reads the same on any rendition.
  const fontSize = Math.max(14, Math.round(width / 38));
  const pad = Math.round(fontSize * 0.9);

  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
       <text x="${width - pad}" y="${height - pad}"
             text-anchor="end"
             font-family="Georgia, serif"
             font-size="${fontSize}"
             fill="#ffffff" fill-opacity="0.55"
             stroke="#000000" stroke-opacity="0.18" stroke-width="0.6">${text
               .replace(/&/g, "&amp;")
               .replace(/</g, "&lt;")
               .replace(/>/g, "&gt;")}</text>
     </svg>`,
  );
}

function watermarkText(): string | null {
  const value = process.env.MEDIA_WATERMARK?.trim();
  return value ? value : null;
}

/**
 * Finds the subject of a photograph.
 *
 * sharp's "attention" strategy picks the crop window with the most
 * detail and contrast, and reports where it landed. Running it against a
 * square tells us roughly where the interesting part of the frame is,
 * which becomes the default `object-position` for every crop on the site.
 *
 * It is a heuristic and it is wrong often enough to matter — a painting
 * with a busy border and a quiet subject fools it — so the editor can
 * always override it. Centre is the fallback if the analysis fails: no
 * worse than having never tried.
 */
async function findFocalPoint(
  input: Buffer,
  width: number,
  height: number,
): Promise<{ focalX: number; focalY: number }> {
  const centre = { focalX: 0.5, focalY: 0.5 };

  try {
    const side = Math.min(width, height);
    const { info } = await sharp(input)
      .rotate()
      .resize(side, side, { fit: "cover", position: sharp.strategy.attention })
      .toBuffer({ resolveWithObject: true });

    // sharp reports where it cropped from. The centre of that window is
    // the focal point, expressed as a fraction of the original frame.
    const left = info.cropOffsetLeft ?? 0;
    const top = info.cropOffsetTop ?? 0;

    // Offsets come back negative (how far the source was shifted).
    const x = (Math.abs(left) + side / 2) / width;
    const y = (Math.abs(top) + side / 2) / height;

    if (!Number.isFinite(x) || !Number.isFinite(y)) return centre;

    return {
      focalX: Math.min(1, Math.max(0, Number(x.toFixed(4)))),
      focalY: Math.min(1, Math.max(0, Number(y.toFixed(4)))),
    };
  } catch {
    return centre;
  }
}

/**
 * Processes one uploaded file.
 *
 * Returns renditions rather than writing them, so the caller decides where
 * they go and nothing is persisted if a later step fails.
 */
export async function processUpload(
  input: Buffer,
  declaredType: string,
  options?: { crop?: NormalizedCrop },
): Promise<ProcessSuccess | ProcessFailure> {
  if (input.byteLength === 0) return { ok: false, error: "That file is empty." };

  if (input.byteLength > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `That file is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`,
    };
  }

  if (!(ACCEPTED_TYPES as readonly string[]).includes(declaredType)) {
    return {
      ok: false,
      error: "Use a JPEG, PNG, WebP, AVIF or TIFF. Convert HEIC files first.",
    };
  }

  // Decode before trusting. `declaredType` came from the browser and means
  // nothing on its own.
  const pipeline = sharp(input, { failOn: "error" });
  let meta;
  try {
    meta = await pipeline.metadata();
  } catch {
    return { ok: false, error: "That file could not be read as an image." };
  }

  if (!meta.width || !meta.height) {
    return { ok: false, error: "That image has no usable dimensions." };
  }

  // An "image" of 40000x40000 is a decompression bomb, not a photograph.
  if (meta.width * meta.height > 80_000_000) {
    return { ok: false, error: "That image's dimensions are implausibly large." };
  }

  const id = mediaId();
  const mark = watermarkText();

  // rotate() applies the EXIF orientation and then the metadata is dropped,
  // so a portrait phone photo is not served sideways.
  let oriented = await pipeline.rotate().toBuffer({ resolveWithObject: true });

  if (options?.crop && oriented.info.width && oriented.info.height) {
    const region = computePixelCrop(
      oriented.info.width,
      oriented.info.height,
      options.crop,
    );
    oriented = await sharp(oriented.data)
      .extract(region)
      .toBuffer({ resolveWithObject: true });
  }

  const working = sharp(oriented.data);

  const base = working.clone().resize({
    width: MAX_EDGE,
    height: MAX_EDGE,
    fit: "inside",
    withoutEnlargement: true,
  });

  const sized = await base.clone().toBuffer({ resolveWithObject: true });
  const width = sized.info.width;
  const height = sized.info.height;

  const composed = mark
    ? sharp(sized.data).composite([
        { input: watermarkSvg(width, height, mark), gravity: "southeast" },
      ])
    : sharp(sized.data);

  const thumbSource = working.clone().resize({
    width: THUMB_EDGE,
    height: THUMB_EDGE,
    fit: "inside",
    withoutEnlargement: true,
  });
  const thumb = await thumbSource.toBuffer({ resolveWithObject: true });

  // Analysed from the already-resized copy rather than the original: the
  // answer is the same and it is far cheaper on a 24-megapixel file.
  const focal = await findFocalPoint(sized.data, width, height);
  const palette = await extractPalette(sized.data);

  // AVIF first, WebP second, JPEG last. Compressed for crisp storefront loads.
  const [avif, webp, jpeg, thumbAvif, thumbWebp, thumbJpeg, blur] =
    await Promise.all([
      composed.clone().avif({ quality: 54 }).toBuffer(),
      composed.clone().webp({ quality: 76, effort: 5 }).toBuffer(),
      composed.clone().jpeg({ quality: 80, mozjpeg: true }).toBuffer(),
      sharp(thumb.data).avif({ quality: 50 }).toBuffer(),
      sharp(thumb.data).webp({ quality: 72, effort: 5 }).toBuffer(),
      sharp(thumb.data).jpeg({ quality: 76, mozjpeg: true }).toBuffer(),
      // 16px wide, inlined as a data URL for the blur placeholder. Small
      // enough that embedding it in the HTML costs nothing.
      working.clone().resize({ width: 16 }).webp({ quality: 40 }).toBuffer(),
    ]);

  const renditions: ProcessedRendition[] = [
    { key: `${id}.avif`, contentType: "image/avif", width, height, data: avif },
    { key: `${id}.webp`, contentType: "image/webp", width, height, data: webp },
    { key: `${id}.jpg`, contentType: "image/jpeg", width, height, data: jpeg },
    {
      key: `${id}-thumb.avif`,
      contentType: "image/avif",
      width: thumb.info.width,
      height: thumb.info.height,
      data: thumbAvif,
    },
    {
      key: `${id}-thumb.webp`,
      contentType: "image/webp",
      width: thumb.info.width,
      height: thumb.info.height,
      data: thumbWebp,
    },
    {
      key: `${id}-thumb.jpg`,
      contentType: "image/jpeg",
      width: thumb.info.width,
      height: thumb.info.height,
      data: thumbJpeg,
    },
  ];

  return {
    ok: true,
    image: {
      id,
      width,
      height,
      bytes: webp.byteLength,
      focalX: focal.focalX,
      focalY: focal.focalY,
      blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
      palette,
      renditions,
      // The master keeps its original bytes, EXIF and all — it is never
      // served, and stripping it would destroy the photographer's record.
      master: { key: `${id}.original`, data: input },
    },
  };
}
