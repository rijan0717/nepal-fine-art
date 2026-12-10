import type { Locale } from "@/i18n/routing";

/**
 * The "NN% OFF" starburst.
 *
 * Sibling of `SoldBadge`, and drawn the same way and for the same
 * reasons: a path rather than a bitmap, so one component serves the
 * 48px corner of a card and the 96px stamp on a detail page without
 * either being a resized screenshot of the other.
 *
 * THE NUMBER IS PASSED IN, NEVER WORKED OUT HERE. `lib/pricing/discount.ts`
 * owns that arithmetic, so the figure on this badge, the figure in the
 * admin preview and the figure beside the struck-through price cannot
 * drift apart.
 *
 * `aria-hidden` on the drawing with a real label on the wrapper: the
 * stamp says "OFF" in English, and a Nepali visitor should hear the
 * saving in Nepali rather than be handed a Latin word in a graphic.
 */

/** Spikes around the edge. The reference has a fine, busy edge. */
const SPIKES = 30;

/**
 * The sunburst outline.
 *
 * Straight lines between an outer and an inner radius — a star, not the
 * petals of the sold rosette. The two badges are deliberately different
 * shapes: they can appear on the same card, and a buyer should be able
 * to tell "this is gone" from "this is cheaper" at a glance, without
 * reading either.
 *
 * Pure maths over constants, evaluated once at module load, so the
 * server and the browser produce byte-identical markup.
 */
function sunburstPath(outer: number, inner: number): string {
  const cx = 50;
  const cy = 44;
  const step = Math.PI / SPIKES;
  let d = "";

  for (let i = 0; i < SPIKES * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = i * step - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    d += i === SPIKES * 2 - 1 ? "" : " ";
  }

  return `${d} Z`;
}

const BURST = sunburstPath(44, 37);

export function DiscountBadge({
  percent,
  locale,
  className = "",
}: {
  /** Whole percent, 1–99. From `discountFor`. */
  percent: number;
  locale: Locale;
  className?: string;
}) {
  const ne = locale === "ne";
  const label = ne ? `${percent}% छुट` : `${percent}% off`;

  // Three digits would overflow the burst, and the helper already
  // refuses anything at 100 or above — this is belt and braces so a bad
  // prop degrades to a cramped badge rather than a broken one.
  const shown = Math.min(Math.max(Math.round(percent), 1), 99);

  return (
    <span className={className} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        {/* The ribbon tail, drawn first so the burst sits over its top
            edge and the two read as one object rather than a circle
            resting on a rectangle. */}
        <path
          d="M34 70 L34 99 L50 90 L66 99 L66 70 Z"
          fill="#B3141D"
        />
        <path d={BURST} fill="#ED1C24" />

        {/*
          TWO CENTRED LINES, NOT THREE PLACED PIECES.

          The number, the percent sign and OFF used to be positioned
          independently to copy a reference stamp. Two digits at 40 units
          are about 44 wide, so "63" ran from 24 to 68 and the percent
          sign sat at 70 — they collided, and on a 48px badge the result
          was an unreadable red blob with a figure smeared through it.
          One string for the figure means the glyphs cannot overlap
          whatever the number, and "OFF" centred beneath it reads at card
          size, which the old arrangement did not.
        */}
        <text
          x="50"
          y="38"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          fontSize="30"
          fontWeight="800"
          letterSpacing="-0.5"
        >
          {shown}%
        </text>
        <text
          x="50"
          y="61"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          fontSize="16"
          fontWeight="800"
          letterSpacing="1"
        >
          OFF
        </text>
      </svg>
    </span>
  );
}
