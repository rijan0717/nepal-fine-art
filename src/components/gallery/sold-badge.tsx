import type { Locale } from "@/i18n/routing";

/**
 * The "sold" ribbon.
 *
 * Replaces a grey text pill that read as a caption rather than a stamp —
 * on a gallery where a sold piece stays on the site permanently, the one
 * thing a visitor must not have to look twice at is whether the work in
 * front of them can still be bought.
 *
 * WHY A RIBBON AND NOT THE ROSETTE IT WAS. The rosette was square, and a
 * square badge over a photograph eats a corner of the picture: at 72px on
 * the detail page it covered a hand's worth of the painting, and on a card
 * it competed with the work for the eye. A banner is the same message in a
 * band a third as tall, it sits across the image rather than on top of it,
 * and — the practical reason — a word set along a ribbon can be read at
 * card size, where a word set inside a circle cannot.
 *
 * INLINE SVG RATHER THAN THE PNG it was drawn from. The artwork behind it
 * is a photograph being sold on its detail; a bitmap badge over it would
 * be the only soft-edged thing on the card at 2x. The path is a few
 * hundred bytes, sharp at any size, and matches the "inline SVG rather
 * than an icon package" choice already made in social-links.
 *
 * IT IS SIZED BY WIDTH ALONE. The drawing is 3:1 and keeps its own
 * proportion, so a caller sets `w-24` and never a height — passing both,
 * as the square version required, is what would squash it.
 *
 * It is `aria-hidden` and paired with real text: the stamp says SOLD in
 * English, and a Nepali visitor gets the word in Nepali from the
 * screen-reader label rather than being handed a Latin word in a graphic.
 */

/**
 * The banner outline.
 *
 * A swallowtail notched into the left end and a point drawn out of the
 * right, which is what makes it read as a length of ribbon rather than as
 * a rectangle with angled corners. Written out rather than computed: six
 * points are clearer as six numbers than as a loop.
 */
const BANNER = "M0 0 H101 L120 20 L101 40 H0 L17 20 Z";

/** The fold behind the left notch. One darker triangle is the whole
 *  illusion of the ribbon turning back on itself. */
const FOLD = "M0 0 L17 20 L0 40 Z";

export function SoldBadge({
  locale,
  className = "",
}: {
  locale: Locale;
  /** Placement and WIDTH belong to the caller. Never a height. */
  className?: string;
}) {
  const label = locale === "ne" ? "बिक्री भइसकेको" : "Sold";

  return (
    <span className={className} role="img" aria-label={label}>
      <svg
        viewBox="0 0 120 40"
        className="block h-auto w-full"
        aria-hidden="true"
      >
        <path d={BANNER} fill="#ED1C24" />
        <path d={FOLD} fill="#B3141D" />
        <text
          x="63"
          y="21"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FFFFFF"
          /* A system sans at a fixed weight: the display face is a serif
             with a long ascender and would not sit in a 40-unit band. */
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          fontSize="22"
          fontWeight="800"
          /* Open, not tight. A ribbon sets its word wide; negative
             tracking is what made the old stamp read as a UI chip. */
          letterSpacing="2.5"
        >
          SOLD
        </text>
      </svg>
    </span>
  );
}
