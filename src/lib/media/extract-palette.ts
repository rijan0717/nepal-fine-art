/**
 * Colour extraction.
 *
 * Its own module, not part of `process.ts`, because that file is
 * `server-only` and the backfill script in `scripts/` has to run this over
 * work uploaded before the palette existed. This one loads sharp but carries
 * no `server-only` guard, so it must never be imported by a client
 * component — the pure half it builds on lives in `palette.ts`.
 */
import sharp from "sharp";
import { familyFor, rankFamilies, type ColourFamily } from "./palette";

/**
 * The colour families covering an image.
 *
 * Read off a 64px copy, not the original: the families are broad bands, the
 * answer does not change, and a full-size scan of a 24-megapixel file on
 * every upload would be pure waste. Alpha is removed first so a transparent
 * corner is not counted as black.
 *
 * Never throws. A piece with no palette is simply absent from the colour
 * filter, which is a far better failure than an upload that cannot complete.
 */
export async function extractPalette(input: Buffer): Promise<ColourFamily[]> {
  try {
    const { data, info } = await sharp(input)
      .rotate()
      .resize(64, 64, { fit: "inside" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const channels = info.channels;
    if (channels < 3) return [];

    const counts = new Map<ColourFamily, number>();
    let total = 0;

    for (let i = 0; i + 2 < data.length; i += channels) {
      const family = familyFor(data[i], data[i + 1], data[i + 2]);
      counts.set(family, (counts.get(family) ?? 0) + 1);
      total++;
    }

    return rankFamilies(counts, total);
  } catch {
    return [];
  }
}
