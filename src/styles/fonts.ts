import {
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";

/**
 * Two families, two scripts.
 *
 * WHAT CHANGED AND WHY. This was Cormorant Garamond over Inter — a
 * high-contrast old-style serif for headings, which is the conventional
 * dress for a fine art gallery. It has been replaced, at the gallery's
 * request, with a geometric grotesque used for everything.
 *
 * Worth knowing what the trade is, since it is easy to reverse: the serif
 * said "gallery" before a word was read, and a geometric sans says
 * "product". What the sans buys is a screen face that holds up at small
 * sizes, in bold, and on a phone — which is where most of this audience
 * actually meets the work — and a single family across headings and
 * interface rather than two competing voices.
 *
 * Plus Jakarta Sans rather than Inter: Inter is a neutral UI face designed
 * to disappear, and the brief was the opposite — the rounded terminals and
 * wider counters are what make the headings read as a brand rather than as
 * a settings screen. Variable weights, so a heading can be 600 and a
 * caption 400 without loading two files.
 *
 * Devanagari is paired deliberately. Noto Sans Devanagari is the closest
 * widely available match in weight and formality; leaving it to a system
 * fallback is how a Nepali heading ends up noticeably lighter and smaller
 * than its English counterpart beside it.
 *
 * next/font self-hosts and subsets these at build time, so there is no
 * render-blocking request to Google and no flash of unstyled text.
 */

/** Latin, everything: headings, artwork titles, interface, running text. */
export const displayLatin = Plus_Jakarta_Sans({
  variable: "--font-display-latin",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

/**
 * The body variable points at the same family.
 *
 * Kept as a separate variable rather than collapsing the two: every
 * stylesheet, the CMS prose rules and the Devanagari fallbacks all name
 * `--font-body-latin` and `--font-display-latin` separately, and splitting
 * the families again later should be a change to this file alone.
 */
export const bodyLatin = displayLatin;

/** Devanagari, everything. */
export const bodyDevanagari = Noto_Sans_Devanagari({
  variable: "--font-body-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const displayDevanagari = bodyDevanagari;

export const fontVariables = [displayLatin.variable, bodyDevanagari.variable].join(
  " ",
);
