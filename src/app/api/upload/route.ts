import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { connection, NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { hasRole } from "@/lib/auth/guards";
import { readSessionUser } from "@/lib/auth/session";

/**
 * Image upload for the CMS editor.
 *
 * An endpoint that writes a caller's bytes into a publicly served
 * directory is the sharpest edge in a CMS, so three things hold:
 *
 *   1. **It is not open.** Editor role or above. Without that check this
 *      is anonymous file hosting on the gallery's domain, which is how a
 *      site ends up serving someone else's phishing page.
 *
 *   2. **The file is decoded before it is believed.** A `Content-Type`
 *      header is a claim. sharp either parses it as an image or it does
 *      not, and only what sharp re-encodes is written — so a polyglot file
 *      with a PHP or HTML payload stapled on loses the payload.
 *
 *   3. **This endpoint never chooses the filename.** The name is random
 *      and the extension comes from what sharp produced, so a caller
 *      cannot write `../../something.js` or re-use an existing name.
 *
 * SVG is refused outright: it is a script container, and an SVG served
 * from this origin can run script against this origin.
 */

const UPLOAD_DIR = "public/uploads";
const PUBLIC_PREFIX = "/uploads";

/** Editorial images are shown at content width; 2000px is generous for
 *  that and still well under anything worth reprinting. */
const MAX_EDGE = 1400;
const MAX_BYTES = 15 * 1024 * 1024;

const ACCEPTED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/tiff",
]);

export async function POST(request: NextRequest) {
  await connection();

  const user = await readSessionUser();
  if (!hasRole(user, "EDITOR")) {
    // 404 rather than 401, matching the admin guards: a prober learns
    // nothing about what lives here.
    return new NextResponse(null, { status: 404 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Malformed upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No file was sent." }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: `Images must be ${Math.round(MAX_BYTES / 1024 / 1024)}MB or smaller.` },
      { status: 413 },
    );
  }

  if (!ACCEPTED.has(file.type)) {
    return NextResponse.json(
      { error: "Use a JPEG, PNG, WebP, AVIF, GIF or TIFF image." },
      { status: 415 },
    );
  }

  const input = Buffer.from(await file.arrayBuffer());

  let output: Buffer;
  let width: number;
  let height: number;
  let extension: string;
  let contentType: string;

  try {
    const pipeline = sharp(input, { failOn: "error", animated: file.type === "image/gif" });
    const meta = await pipeline.metadata();

    if (!meta.width || !meta.height) {
      return NextResponse.json({ error: "That file is not an image." }, { status: 415 });
    }
    if (meta.width * meta.height > 80_000_000) {
      return NextResponse.json(
        { error: "That image's dimensions are implausibly large." },
        { status: 413 },
      );
    }

    // An animated GIF is kept as a GIF — re-encoding it to WebP would be a
    // surprise. Everything else becomes WebP, which is smaller everywhere
    // and is understood by every browser the site supports.
    const animated = file.type === "image/gif" && (meta.pages ?? 1) > 1;

    const resized = pipeline
      // rotate() applies EXIF orientation; the metadata is then dropped,
      // which also removes any GPS coordinates the photograph carried.
      .rotate()
      .resize({
        width: MAX_EDGE,
        height: MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      });

    const encoded = animated
      ? await resized.gif().toBuffer({ resolveWithObject: true })
      : await resized.webp({ quality: 76, effort: 5 }).toBuffer({ resolveWithObject: true });

    output = encoded.data;
    width = encoded.info.width;
    height = encoded.info.height;
    extension = animated ? "gif" : "webp";
    contentType = animated ? "image/gif" : "image/webp";
  } catch {
    return NextResponse.json(
      { error: "That file could not be read as an image." },
      { status: 415 },
    );
  }

  // Name chosen here, never by the caller. Date-partitioned so the
  // directory does not become one flat folder of thousands of files.
  const now = new Date();
  const folder = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const name = `${randomBytes(9).toString("hex")}.${extension}`;

  try {
    const directory = join(process.cwd(), UPLOAD_DIR, folder);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, name), output);
  } catch (error) {
    console.error("[upload] could not write file", error);
    return NextResponse.json({ error: "Could not store that image." }, { status: 500 });
  }

  return NextResponse.json({
    url: `${PUBLIC_PREFIX}/${folder}/${name}`,
    width,
    height,
    contentType,
  });
}
