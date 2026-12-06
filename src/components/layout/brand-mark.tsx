import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";

/**
 * The gallery's emblem.
 *
 * TWO VERSIONS, because the mark is transparent. The navy one
 * (`logo.svg`) is for paper; the cream one (`logo-light.svg`) is for a
 * dark surface. A transparent mark put on the wrong background does not
 * look wrong so much as it disappears, which is worse — nobody files a
 * bug about a logo they cannot see.
 *
 * IT RENDERS NOTHING WHEN THE FILE IS ABSENT. The check is one
 * `existsSync` at module load, not per render, and it exists because the
 * failure it prevents is site-wide: `next/image` pointed at a missing
 * public file puts a broken-image icon in the header of every page. A
 * missing emblem should cost the site its emblem, not its header. A
 * running dev server needs a restart to re-evaluate this module.
 *
 * ON THE ALT TEXT. Empty, deliberately, wherever the wordmark sits beside
 * it: the gallery's name is already there as text, and a screen reader
 * announcing "Nepal Fine Art Gallery logo, Nepal Fine Art Gallery" is the
 * commonest avoidable noise in a site header. Pass `alt` explicitly for
 * the one case where the mark stands alone.
 *
 * ON THE WORDMARK. Kept as live text beside the image rather than being
 * baked into it. A logo file is invisible to a search engine, unreadable
 * at 16px on a phone, and gone entirely if the asset fails to load.
 */

const SOURCES = {
  /** Navy on transparent — for paper and any light surface. */
  dark: "/brand/logo.svg",
  /** Cream on transparent — for ink, photography, anything dark. */
  light: "/brand/logo-light.svg",
  /**
   * The artwork alone: temple and statue, with the wordmark cropped off.
   *
   * For the places the mark is used large and faint — the hero watermark
   * — where the lettering is unreadable anyway and only muddies the
   * headline sitting over it. Generated from logo.svg by measuring the
   * remaining paths, not by guessing a viewBox; see the note in
   * public/brand/README.md.
   */
  emblem: "/brand/logo-emblem.svg",
} as const;

export type BrandMarkVariant = keyof typeof SOURCES;

/** Resolved once, at module load. */
const AVAILABLE: Record<BrandMarkVariant, boolean> = {
  dark: existsSync(join(process.cwd(), "public", SOURCES.dark)),
  light: existsSync(join(process.cwd(), "public", SOURCES.light)),
  emblem: existsSync(join(process.cwd(), "public", SOURCES.emblem)),
};

export function BrandMark({
  size = 44,
  alt = "",
  className = "",
  priority = false,
  variant = "dark",
}: {
  size?: number;
  alt?: string;
  className?: string;
  priority?: boolean;
  /** `light` for the cream mark, on dark backgrounds. */
  variant?: BrandMarkVariant;
}) {
  // Falls back to whichever version exists rather than rendering nothing
  // just because the light one has not been supplied.
  const chosen = AVAILABLE[variant]
    ? variant
    : AVAILABLE.dark
      ? "dark"
      : null;

  // Both the full mark (892×855.52) and the cropped emblem (892×564) are
  // wider than they are tall. Using 1:1 for the full mark lets `h-auto`
  // shrink the rendered height below the attribute, triggering Next's
  // aspect-ratio warning.
  const ratio = chosen === "emblem" ? 564 / 892 : 855.52 / 892;

  if (!chosen) return null;

  return (
    <Image
      src={SOURCES[chosen]}
      alt={alt}
      width={size}
      height={Math.round(size * ratio)}
      priority={priority}
      // `h-auto` because the mark is square and callers size it by
      // width: Next warns when CSS changes one dimension and not the
      // other, since that is how an image ends up stretched. Stating it
      // here means no call site has to remember.
      //
      // `shrink-0` stops a flex header squeezing it into an oval.
      className={`h-auto shrink-0 ${className}`}
    />
  );
}
