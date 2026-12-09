import type { Locale } from "@/i18n/routing";

/**
 * The "sold" rosette.
 *
 * Replaces a grey text pill that read as a caption rather than a stamp —
 * on a gallery where a sold piece stays on the site permanently, the one
 * thing a visitor must not have to look twice at is whether the work in
 * front of them can still be bought.
 *
 * INLINE SVG RATHER THAN THE PNG it was drawn from. The artwork behind it
 * is a photograph being sold on its detail; a bitmap badge over it would
 * be the only soft-edged thing on the card at 2x, and at the sizes used
 * here (28–72px from a 512px source) the browser would be downscaling a
 * quarter-megapixel image to a thumbnail on every card in the grid. The
 * path is a few hundred bytes, sharp at any size, and matches the "inline
 * SVG rather than an icon package" choice already made in social-links.
 *
 * It is `aria-hidden` and paired with real text: the stamp says SOLD in
 * English, and a Nepali visitor gets the word in Nepali from the
 * screen-reader label rather than being handed a Latin word in a graphic.
 */

/** How many bumps run round the edge. Twenty, matching the reference
 *  stamp: twenty-four read as a fine saw at card size rather than as the
 *  chunky bottle-cap edge the mark is supposed to have. */
const POINTS = 20;

/**
 * The scalloped outline, as one closed path.
 *
 * Built by walking the circle and alternating between two radii, joining
 * each pair with a quadratic curve so the edge reads as petals rather than
 * as a saw. Computed once at module load from constants — identical on the
 * server and in the browser, so there is nothing here for hydration to
 * disagree about.
 */
function scallopedPath(outer: number, inner: number): string {
  const cx = 50;
  const cy = 50;
  const step = (Math.PI * 2) / POINTS;
  let d = "";

  for (let i = 0; i < POINTS; i += 1) {
    const angle = i * step - Math.PI / 2;
    const next = (i + 1) * step - Math.PI / 2;
    const mid = angle + step / 2;

    const x = cx + Math.cos(angle) * inner;
    const y = cy + Math.sin(angle) * inner;
    const cxp = cx + Math.cos(mid) * outer;
    const cyp = cy + Math.sin(mid) * outer;
    const nx = cx + Math.cos(next) * inner;
    const ny = cy + Math.sin(next) * inner;

    d += i === 0 ? `M${x.toFixed(2)} ${y.toFixed(2)}` : "";
    d += ` Q${cxp.toFixed(2)} ${cyp.toFixed(2)} ${nx.toFixed(2)} ${ny.toFixed(2)}`;
  }

  return `${d} Z`;
}

const EDGE = scallopedPath(50, 42.5);

export function SoldBadge({
  locale,
  className = "",
}: {
  locale: Locale;
  /** Sizing and placement belong to the caller. */
  className?: string;
}) {
  const label = locale === "ne" ? "बिक्री भइसकेको" : "Sold";

  return (
    <span className={className} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <path d={EDGE} fill="#ED1C24" />
        {/* The inner ring is a stroked circle rather than a second filled
            shape, so the red shows through and the badge stays two
            colours at any size. */}
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.4"
        />
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FFFFFF"
          /* A system sans at a fixed weight: the display face is a serif
             with a long ascender and would not sit in a 72px circle. */
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          /* 22, not 26: measured against the reference, where SOLD spans
             about 60 of 100 units and sits clear inside the ring. At 26 the
             S and the D crossed the white ring, which is what made the
             stamp look assembled rather than printed. */
          fontSize="22"
          fontWeight="700"
          /* Open, not tight. The reference sets SOLD wide inside the ring;
             negative tracking is what made it read as a UI chip. */
          letterSpacing="1.2"
        >
          SOLD
        </text>
      </svg>
    </span>
  );
}
