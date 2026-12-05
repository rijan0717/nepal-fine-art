import {
  Cinzel,
  Plus_Jakarta_Sans,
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
 * so it is a display face and nothing else.
 *
 * BODY IS A SANS, AND THAT IS DELIBERATE. It was EB Garamond, on the
 * argument that one old-style tradition should run from the heading to
 * the footnote. That argument holds for prose and fails for the parts of
 * the site people have to USE: a field label at 12px, an input someone
 * types a Nepali phone number into, a price in a cart. Plus Jakarta Sans
 * is what those want — open apertures, unambiguous figures, and it
 * legible at the sizes a form needs. The prestige stays where it reads,
 * in the headings; the usability goes where it is needed.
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
  // 700 is here because globals.css asks for it on h3 and below. A
  // weight the browser cannot find it synthesises by smearing the
  // outlines, which on a high-contrast Roman face looks like a printing
  // fault rather than like bold.
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

/** Latin body — interface, running text, labels, inputs, specifications. */
export const bodyLatin = Plus_Jakarta_Sans({
  variable: "--font-body-latin",
  subsets: ["latin"],
  // 600 for field labels, which are small caps at 12px and disappear at
  // 400; 700 for the few places something must shout.
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

/** Devanagari display — the Nepali counterpart to Cinzel. */
export const displayDevanagari = Noto_Serif_Devanagari({
  variable: "--font-display-devanagari",
  subsets: ["devanagari"],
  // Matched to the Latin above, or a Nepali h3 renders a weight lighter
  // than its English twin on the same page.
  weight: ["400", "500", "600", "700"],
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
