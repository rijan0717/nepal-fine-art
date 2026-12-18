import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Marquee } from "@/components/animations";

/**
 * The band of claims between the work and the artist.
 *
 * Two rows of large type travelling in opposite directions. What it is
 * for is the gap in the page it sits in: above it the visitor has just
 * scrolled a wall of paintings and below it they are asked to care about
 * a painter they have never heard of. The band is the sentence in
 * between — what this gallery is, in six phrases, read in the time it
 * takes to scroll past.
 *
 * IT IS DELIBERATELY SMALL. The first cut set these at `text-5xl`, and
 * on a wide screen that made the band the largest type on the home page
 * — larger than the artwork titles directly above it. A gallery whose
 * loudest voice is its own marketing copy has its priorities inverted.
 * The band now sets a little above body size, so it reads as a rubric
 * under the work rather than as a banner over it.
 *
 * WHY TWO ROWS AND NOT ONE. A single travelling row reads as a ticker,
 * which is a news bar, which is a thing a visitor has learned to ignore.
 * Two rows passing each other read as a texture instead, and the eye
 * settles on individual phrases rather than tracking the movement.
 *
 * WHY THE PHRASES ARE SPLIT ACROSS TWO KEY SETS rather than one list:
 * the message catalogue here has no arrays anywhere in it, and inventing
 * the first one for a decorative band would make it the thing every
 * future translator has to understand. Flat keys gathered into an array
 * at the call site is what `ShippingAndFraming` already does.
 *
 * EACH ROW IS NAMED. `Marquee` is a focusable scrolling region, so
 * each row is a tab stop, and a tab stop has to say what it is. The two
 * names split the six phrases the way the rows do: what the work is,
 * and what happens to it after it is bought.
 *
 * ON SPEED. `Marquee` takes seconds per pass, not pixels per second, so
 * a row whose translation is shorter drifts more slowly for the same
 * number. The Nepali phrases here run roughly a fifth shorter than the
 * English, which is well inside the range where nobody notices — but it
 * is why the speeds are chosen per locale rather than fixed.
 */
export async function KineticBand({ locale }: { locale: Locale }) {
  const t = await getTranslations("homeSections");
  const ne = locale === "ne";

  const top = [t("bandOriginal"), t("bandHand"), t("bandSigned")];
  const bottom = [t("bandCertified"), t("bandKathmandu"), t("bandShipped")];

  // Slightly different speeds so the two rows never settle into a rhythm
  // with each other. Equal speeds make the band pulse: the same pair of
  // phrases meets in the middle on every pass, which draws the eye back
  // to the movement — the one thing this is supposed to avoid.
  const topSpeed = ne ? 30 : 34;
  const bottomSpeed = ne ? 35 : 40;

  return (
    <section
      aria-label={ne ? "ग्यालरीको परिचय" : "About this gallery"}
      className="bg-paper-sunk border-y border-line py-6 sm:py-8 overflow-hidden"
    >
      <Marquee
        label={t("bandLabelWork")}
        speed={topSpeed}
        direction="left"
        gap="2rem"
        className="mb-1 sm:mb-2"
        itemsClassName="items-baseline"
      >
        {top.map((phrase) => (
          <Phrase key={phrase} text={phrase} />
        ))}
      </Marquee>

      {/* The second row is muted and travels the other way. Two rows at
          equal weight compete; one leading and one trailing reads as a
          single band with a depth to it. */}
      <Marquee
        label={t("bandLabelProvenance")}
        speed={bottomSpeed}
        direction="right"
        gap="2rem"
        itemsClassName="items-baseline"
      >
        {bottom.map((phrase) => (
          <Phrase key={phrase} text={phrase} muted />
        ))}
      </Marquee>
    </section>
  );
}

/**
 * One phrase and the mark that follows it.
 *
 * The lozenge is scenery, so it is `aria-hidden`: a screen reader
 * announcing "black diamond" between every claim would turn six short
 * phrases into a list of punctuation.
 */
function Phrase({ text, muted = false }: { text: string; muted?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-baseline gap-[2rem] whitespace-nowrap text-lg sm:text-xl lg:text-2xl ${
        muted ? "text-ink-faint" : "text-ink"
      }`}
    >
      {text}
      <span aria-hidden="true" className="text-accent text-[0.6em]">
        ◆
      </span>
    </span>
  );
}
