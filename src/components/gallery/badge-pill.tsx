import type { Locale } from "@/i18n/routing";
import type { BadgeTone } from "@/lib/badges/tones";

/**
 * An editorial badge — "Best seller", "Antique piece".
 *
 * A pill, not a stamp. The two rosettes on a card say something about
 * the transaction (it is gone; it is cheaper) and earn their weight;
 * these say something about the piece, there may be two of them, and
 * three competing stamps on one photograph is a jumble sale. Quiet type
 * on a solid ground reads as a label, which is what it is.
 *
 * The tone comes from a fixed list — see `BADGE_TONES`. Tailwind compiles
 * the classes it can see in the source, so a class name built at runtime
 * from a database value would produce markup with no CSS behind it; the
 * map below is what makes the colours actually exist in the stylesheet.
 */
const TONE: Record<BadgeTone, string> = {
  accent: "bg-accent text-ink",
  deep: "bg-deep text-paper",
  sold: "bg-sold text-paper",
  available: "bg-available text-paper",
  ink: "bg-ink text-paper",
};

export type DisplayBadge = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  tone: BadgeTone;
};

export function BadgePill({
  badge,
  locale,
  className = "",
}: {
  badge: DisplayBadge;
  locale: Locale;
  className?: string;
}) {
  // Falls back to English per badge: a half-translated list should show
  // the label somebody can read, not a gap.
  const ne = locale === "ne";
  const name = (ne && badge.nameNe) || badge.nameEn;

  return (
    <span
      lang={ne && badge.nameNe ? "ne-NP" : "en"}
      className={`inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] leading-tight ${
        TONE[badge.tone] ?? TONE.accent
      } ${className}`}
    >
      {name}
    </span>
  );
}
