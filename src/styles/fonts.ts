import {
  Cinzel,
  EB_Garamond,
  Noto_Sans_Devanagari,
  Noto_Serif_Devanagari,
} from "next/font/google";

/**
 * Four families, two scripts, matched to the emblem.
 *
 * WHY THESE. The logo's wordmark is not set in a typeface at all — it is
 * outlined paths — so there is no font name to copy. What it looks like is
 * unmistakable though: classical Roman capitals in the Trajan lineage,
 * widely letter-spaced, with high stroke contrast. Cinzel is the closest
 * thing on Google Fonts to those letterforms, and it is what the headings
 * use so that the page and the roundel read as one object rather than as a
 * logo dropped onto somebody else's website.
 *
 * Cinzel is CAPITALS in practice — its lowercase is a set of small caps —
 * so it is a display face and nothing else. Body text is EB Garamond: the
 * same old-style tradition, drawn for reading at length, and it does not
 * fight the headings above it.
 *
 * This reverses the geometric sans that was here, which was chosen for the
 * opposite brief: hold up small, bold and on a phone. It did that well;
 * what it could not do was belong to this mark. The swap back is two
 * imports and two lines.
 *
 * DEVANAGARI IS PAIRED DELIBERATELY. Noto Serif Devanagari for headings,
 * matching the weight and formality of the Latin beside it; Noto Sans
 * Devanagari for body, because Devanagari is clearer without serifs at
 * reading sizes and the script's own conventions do not map onto "serif
 * for running text". Leaving either to a system fallback is how a Nepali
 * heading ends up visibly lighter and smaller than its English twin.
 *
 * next/font self-hosts and subsets these at build time, so there is no
 * render-blocking request to Google and no flash of unstyled text.
 */

/** Latin display — headings, artwork titles, the wordmark. */
export const displayLatin = Cinzel({
  variable: "--font-display-latin",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

/** Latin body — interface, running text, specifications. */
export const bodyLatin = EB_Garamond({
  variable: "--font-body-latin",
  subsets: ["latin"],
  display: "swap",
});

/** Devanagari display — the Nepali counterpart to Cinzel. */
export const displayDevanagari = Noto_Serif_Devanagari({
  variable: "--font-display-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  display: "swap",
});

/** Devanagari body — the Nepali counterpart to EB Garamond. */
export const bodyDevanagari = Noto_Sans_Devanagari({
  variable: "--font-body-devanagari",
  subsets: ["devanagari"],
  display: "swap",
});

export const fontVariables = [
  displayLatin.variable,
  bodyLatin.variable,
  displayDevanagari.variable,
  bodyDevanagari.variable,
].join(" ");
