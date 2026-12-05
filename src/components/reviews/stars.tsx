import type { Locale } from "@/i18n/routing";

/**
 * A rating, as stars.
 *
 * READ-ONLY. The interactive one is in review-form.tsx, because a
 * control and a label are different things and sharing one component
 * between them is how a decoration ends up focusable.
 *
 * The number is the accessible name — "4.5 out of 5" — and the stars
 * themselves are hidden. A screen reader counting nine filled paths is
 * not being told the rating.
 */
export function Stars({
  rating,
  locale,
  size = 16,
}: {
  rating: number;
  locale: Locale;
  size?: number;
}) {
  const rounded = Math.round(rating * 2) / 2;

  return (
    <span className="inline-flex items-center gap-0.5 align-middle">
      {[1, 2, 3, 4, 5].map((position) => (
        <Star key={position} fill={fillFor(position, rounded)} size={size} />
      ))}
      <span className="sr-only">
        {locale === "ne"
          ? `${rating} मध्ये ५`
          : `${rating} out of 5`}
      </span>
    </span>
  );
}

/** How much of one star is filled: none, half or all. */
function fillFor(position: number, rating: number): 0 | 0.5 | 1 {
  if (rating >= position) return 1;
  if (rating >= position - 0.5) return 0.5;
  return 0;
}

/**
 * One star, empty, half or full.
 *
 * The half is a second, full star laid over the outline and clipped to
 * half its width by an overflow box. The obvious alternative is an SVG
 * linear gradient, which needs a unique `id` per instance — and a
 * generated id differs between the server render and the client's,
 * which is a hydration mismatch. No id, no mismatch.
 */
function Star({ fill, size }: { fill: 0 | 0.5 | 1; size: number }) {
  return (
    <span
      className="relative inline-block shrink-0 text-accent"
      style={{ width: size, height: size }}
    >
      <Glyph size={size} filled={fill === 1} />
      {fill === 0.5 && (
        <span
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: size / 2 }}
        >
          <Glyph size={size} filled />
        </span>
      )}
    </span>
  );
}

function Glyph({ size, filled }: { size: number; filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      className="block"
    >
      <path
        d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
