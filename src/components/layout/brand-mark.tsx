import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";

/**
 * The gallery's emblem.
 *
 * ON THE FILE. The artwork lives at `public/brand/logo.svg` or
 * `logo.png` — see `public/brand/README.md` for the full list and sizes.
 * It is a roundel, so it is drawn into a square box and nothing crops it.
 *
 * IT RENDERS NOTHING WHEN THE FILE IS ABSENT. The check is one
 * `existsSync` at module load, not per render, and it exists because the
 * failure it prevents is ugly and site-wide: `next/image` pointed at a
 * missing public file puts a broken-image icon in the header of every
 * page. A missing emblem should cost the site its emblem, not its header.
 * Add the file and it appears; no code change, though a running dev
 * server needs a restart to re-evaluate this module.
 *
 * ON THE ALT TEXT. Empty, deliberately, wherever the wordmark sits beside
 * it: the gallery's name is already there as text, and a screen reader
 * announcing "Nepal Fine Art Gallery logo, Nepal Fine Art Gallery" is the
 * commonest avoidable noise in a site header. Pass `alt` explicitly for
 * the one case where the mark stands alone.
 *
 * ON THE WORDMARK. Kept as real text beside the image rather than being
 * baked into it. A logo file is invisible to a search engine, unreadable
 * at 16px on a phone, and gone entirely if the asset fails to load; the
 * text is none of those things, and the emblem carries the character.
 */

/** SVG wins where both exist: sharper at every size, and smaller. */
const CANDIDATES = ["/brand/logo.svg", "/brand/logo.png"] as const;

const LOGO_SRC =
  CANDIDATES.find((candidate) =>
    existsSync(join(process.cwd(), "public", candidate)),
  ) ?? null;

export function BrandMark({
  size = 44,
  alt = "",
  className = "",
  priority = false,
}: {
  size?: number;
  alt?: string;
  className?: string;
  priority?: boolean;
}) {
  if (!LOGO_SRC) return null;

  return (
    <Image
      src={LOGO_SRC}
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      // The roundel has its own internal padding, so it needs no more;
      // `shrink-0` stops a flex header squeezing it into an oval.
      className={`shrink-0 ${className}`}
    />
  );
}
