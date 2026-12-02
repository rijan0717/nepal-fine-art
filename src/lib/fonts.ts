import {
  Cormorant_Garamond,
  Inter,
  Noto_Sans_Devanagari,
  Noto_Serif_Devanagari,
} from "next/font/google";

/**
 * Four families, two scripts. Latin and Devanagari are paired so that a
 * heading in Nepali reads with the same weight and formality as its English
 * counterpart rather than defaulting to a system fallback.
 *
 * next/font self-hosts and subsets these at build time, so there is no
 * render-blocking request to Google and no flash of unstyled text.
 */

/** Latin display — headings, artwork titles, pull quotes. */
export const displayLatin = Cormorant_Garamond({
  variable: "--font-display-latin",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

/** Latin body — interface, running text, specifications. */
export const bodyLatin = Inter({
  variable: "--font-body-latin",
  subsets: ["latin"],
  display: "swap",
});

/** Devanagari display — the Nepali counterpart to Cormorant. */
export const displayDevanagari = Noto_Serif_Devanagari({
  variable: "--font-display-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  display: "swap",
});

/** Devanagari body — the Nepali counterpart to Inter. */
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
