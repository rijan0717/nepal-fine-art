import "dotenv/config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import mongoose from "mongoose";
import { extractPalette } from "../src/lib/media/extract-palette.ts";

/**
 * Gives every already-uploaded artwork its colour families.
 *
 * `palette` was on the model long before anything wrote to it, so without
 * this the colour filter is live and every swatch returns nothing — which
 * reads as a broken feature rather than an empty catalogue.
 *
 * Analyses the first photograph, because that is the image that represents
 * the piece everywhere else and the one the filter answers for. Reads the
 * served derivative rather than the master: the families are broad bands, so
 * the resized copy gives the same answer for a fraction of the work.
 *
 *   node --import tsx scripts/backfill-palette.mjs          # write
 *   node --import tsx scripts/backfill-palette.mjs --dry    # report only
 *   node --import tsx scripts/backfill-palette.mjs --force  # redo them all
 *
 * Idempotent: without --force it skips anything that already has a palette,
 * so it is safe to run again after adding photographs.
 */

const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");

// No fallback: this script updates documents in place, so a default URI would
// modify whichever database the string happened to name.
const URI = process.env.MONGODB_URI;
if (!URI) {
  console.error(
    "MONGODB_URI is not set. Add it to .env.local, e.g. mongodb://127.0.0.1:27017/nepal_fine_art",
  );
  process.exit(1);
}
const PUBLIC_DIR = process.env.MEDIA_PUBLIC_DIR ?? "public/media";
const PUBLIC_PREFIX = process.env.MEDIA_PUBLIC_PREFIX ?? "/media";

/** The file behind a derivative URL. Null for anything served elsewhere. */
function fileFor(url) {
  if (typeof url !== "string" || !url.startsWith(`${PUBLIC_PREFIX}/`)) return null;
  const key = url.slice(PUBLIC_PREFIX.length + 1);
  if (!key || key.includes("..")) return null;
  return join(process.cwd(), PUBLIC_DIR, key);
}

const client = await mongoose.connect(URI);
const db = client.connection.db;
const artworks = db.collection("artworks");
const assets = db.collection("mediaAssets");

const query = FORCE
  ? { "images.0": { $exists: true } }
  : {
      "images.0": { $exists: true },
      $or: [{ palette: { $exists: false } }, { palette: { $size: 0 } }],
    };

const docs = await artworks
  .find(query)
  .project({ slugEn: 1, images: 1, palette: 1 })
  .toArray();

console.log(
  `${docs.length} artwork(s) to analyse${DRY ? " (dry run, nothing will be written)" : ""}.`,
);

let written = 0;
let skipped = 0;

for (const doc of docs) {
  const images = [...(doc.images ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );
  const first = images[0];
  const path = fileFor(first?.thumbUrl ?? first?.url);

  if (!path) {
    console.log(`  skip  ${doc.slugEn}: first image is not a local derivative`);
    skipped++;
    continue;
  }

  let palette;
  try {
    palette = await extractPalette(await readFile(path));
  } catch {
    console.log(`  skip  ${doc.slugEn}: could not read ${path}`);
    skipped++;
    continue;
  }

  if (palette.length === 0) {
    console.log(`  skip  ${doc.slugEn}: no colour could be read`);
    skipped++;
    continue;
  }

  console.log(`  ${DRY ? "would" : "set  "} ${doc.slugEn}: ${palette.join(", ")}`);

  if (!DRY) {
    await artworks.updateOne({ _id: doc._id }, { $set: { palette } });
    // Keep the asset in step, so re-attaching it elsewhere carries the
    // palette rather than forcing another analysis.
    if (first?.mediaId) {
      await assets.updateOne({ mediaId: first.mediaId }, { $set: { palette } });
    }
    written++;
  }
}

console.log(
  DRY
    ? `Dry run complete. ${docs.length - skipped} would be written, ${skipped} skipped.`
    : `Done. ${written} written, ${skipped} skipped.`,
);

await mongoose.disconnect();
