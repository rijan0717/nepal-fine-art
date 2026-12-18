import { Suspense } from "react";
import { CardSlideshow } from "./card-slideshow";
import { SoldBadge } from "./sold-badge";
import { DiscountBadge } from "./discount-badge";
import { BadgePill } from "./badge-pill";
import { discountFor } from "@/lib/pricing/discount";
import { WishlistHeartButton } from "@/components/wishlist/wishlist-heart-button";
import { Price, PriceFallback } from "@/components/pricing/price";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ArtworkListItem } from "@/lib/artworks/queries";
import {
  formatDimensions,
  formatNpr,
  localise,
  slugFor,
} from "@/lib/content/localise";

/**
 * One artwork in a grid.
 *
 * The image box holds a fixed aspect ratio whatever the artwork's real
 * proportions, so a row of cards does not jump as images load — layout shift
 * is the easiest way to fail the CLS budget on an image-led site
 * (proposal section 12).
 */
export async function ArtworkCard({
  artwork,
  locale,
  priority = false,
  layout = "grid",
}: {
  artwork: ArtworkListItem;
  locale: Locale;
  priority?: boolean;
  /**
   * How the card arranges itself.
   *
   * The SAME card either way — same photograph, same badges, same price,
   * same links. Only the direction changes. A separate "row" component
   * would be the third place the sold badge has to be remembered, and the
   * one that would be forgotten.
   */
  layout?: "grid" | "list";
}) {
  const t = await getTranslations("artwork");

  const title = localise(artwork, "title", locale);
  const slug = slugFor(artwork, locale);
  const price = formatNpr(artwork.priceNpr, locale);
  const dimensions = formatDimensions(artwork.widthCm, artwork.heightCm);
  const medium = localise(artwork, "medium", locale).value;
  const image = artwork.images[0];
  const isSold = artwork.status === "SOLD";
  const discount = discountFor(artwork.priceNpr, artwork.compareAtNpr);

  // Every photograph the list query carried, in order. The first is the
  // one shown at rest; the rest slide past while the pointer is on the
  // card. Localising the alt here keeps the client component free of
  // next-intl.
  const slides = artwork.images.map((candidate) => ({
    url: candidate.url,
    alt: localise(candidate, "alt", locale).value,
    blurDataUrl: candidate.blurDataUrl,
    focalX: candidate.focalX,
    focalY: candidate.focalY,
  }));

  const isList = layout === "list";

  // Localised once, and only where it is read. `localise` falls back to the
  // English line when the Nepali one is missing and reports which language
  // came back, so the paragraph can carry the right `lang` rather than
  // telling a screen reader to pronounce English as Nepali.
  // The emptiness is tested AFTER localising, not before: a piece with a
  // Nepali line and no English one is still described in Nepali.
  const localisedSummary = localise(artwork, "summary", locale);
  const summary = localisedSummary.value.trim() ? localisedSummary : null;

  const figure = (
    <>
      {/*
        The figure is NOT inside the anchor.

        It carries the slideshow's arrows, and a <button> inside an <a>
        is invalid HTML that gives a keyboard user an ambiguous target —
        the same reason the enquiry link at the foot of this card sits
        outside it. Navigation is an overlay link instead, stretched over
        the image and underneath the arrows.
      */}
      {/*
        ONE SHAPE ACROSS A ROW, THE WORK'S OWN SHAPE DOWN A LIST.

        The grid gave each card the ratio of the piece in it — 4:3 for a
        landscape, 4:5 for a portrait — so in a row of four, the text
        under a wide painting began a hundred pixels above the text under
        a tall one. Lining the words up and letting the pictures differ
        was never going to work: the pictures are what sets the height.

        A square is the fair middle for a mixed catalogue. It takes the
        same amount from a wide work as from a tall one, where the 4:5
        this card used to default to would have taken a third off every
        landscape. Nothing is lost in the crop that the piece's own page
        does not show whole, and the focal point from upload keeps the
        subject in frame — see `focalX` in the catalogue model.

        A list row has only itself to line up with, so there each piece
        keeps its proportions.
      */}
      <div
        data-artwork-figure
        className={`relative bg-paper-deep overflow-hidden ${
          isList
            ? artwork.orientation === "LANDSCAPE"
              ? "aspect-[4/3]"
              : artwork.orientation === "SQUARE"
                ? "aspect-square"
                : "aspect-[4/5]"
            : "aspect-square"
        }`}
      >
        {image ? (
          <CardSlideshow
            images={slides}
            priority={priority}
            /* The list column is 208px at most, so telling the browser
                it may be 30vw makes it fetch a desktop-sized file for a
                thumbnail on every row. */
            sizes={
              isList
                ? "(min-width: 640px) 208px, 120px"
                : "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
            }
            className="transition-transform duration-500 group-hover:scale-[1.02]"
            labels={{ previous: t("previousImage"), next: t("nextImage") }}
            overlay={
              <Link
                href={{ pathname: "/artworks/[slug]", params: { slug } }}
                aria-hidden="true"
                tabIndex={-1}
                className="absolute inset-0 z-10"
              >
                <span className="sr-only">{title.value}</span>
              </Link>
            }
          />
        ) : (
          <>
            <div className="absolute inset-0 bg-paper-deep" aria-hidden="true" />
            <Link
              href={{ pathname: "/artworks/[slug]", params: { slug } }}
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 z-10"
            >
              <span className="sr-only">{title.value}</span>
            </Link>
          </>
        )}

        <WishlistHeartButton
          item={{
            artworkId: artwork.id,
            slug,
            titleEn: artwork.titleEn,
            titleNe: artwork.titleNe,
            priceNpr:
              artwork.priceNpr !== null ? String(artwork.priceNpr) : null,
            imageUrl: image?.url ?? null,
          }}
          labelAdd={locale === "ne" ? "इच्छासूचीमा राख्नुहोस्" : "Add to wishlist"}
          labelSaved={locale === "ne" ? "इच्छासूचीमा सुरक्षित" : "Saved in wishlist"}
        />

        {/* Sold outranks a discount: a saving on something nobody can
            buy is worse than no badge at all, so they never both show. */}
        {isSold ? (
          <SoldBadge
            locale={locale}
            corner
            /*
              ACROSS THE CORNER, NOT ALONG THE TOP.

              Laid flat, the ribbon ran straight into the wishlist heart
              in the opposite corner: in the list the picture is 120px
              wide on a phone, and a ribbon wide enough to read plus a
              44px target left nothing between them. Turned through the
              corner it crosses the one part of a framed work that is
              least often the subject, clears the heart at every width,
              and is the way a "sold" band is drawn on a real picture
              anyway.

              The turn is the badge's own, not a `-rotate-` and a pair of
              offsets out here: rotating the flat 3:1 box about its centre
              threw its point above the figure, and the `overflow-hidden`
              sheared the tip off. `corner` draws the same ribbon turned
              inside a square, so it sits in the corner at any width, and
              the swallowtail is still cropped by the figure's left edge.

              Width only, and it pins to the corner it is drawn in. The
              list is narrower than the grid in proportion, not wider:
              the turned ribbon reaches across 95% of its own box, and
              at 120px — the narrowest a list picture gets — anything
              above about two thirds puts the point under the heart.

              It takes no clicks. The badge sits above the link that
              covers the picture, and turned through the corner it spans
              half the figure's width and half its height — without
              `pointer-events-none` that whole quarter of the card stops
              opening the piece it is describing.
            */
            className={`pointer-events-none absolute top-0 left-0 z-20 block drop-shadow-[0_2px_6px_rgba(28,25,23,0.35)] ${
              isList ? "w-[64%] sm:w-[56%]" : "w-[52%] sm:w-[46%]"
            }`}
          />
        ) : (
          discount && (
            <DiscountBadge
              percent={discount.percent}
              locale={locale}
              /* Above the overlay link like the ribbon, and for the
                 same reason not in front of it. */
              className="pointer-events-none absolute top-2 left-2 z-20 block h-12 w-12 sm:h-14 sm:w-14 drop-shadow-[0_2px_6px_rgba(28,25,23,0.35)]"
            />
          )
        )}
      </div>
    </>
  );

  const details = (
    <>
      <Link
        href={{ pathname: "/artworks/[slug]", params: { slug } }}
        className={isList ? "block" : "flex flex-1 flex-col"}
      >
        <div
          className={isList ? "" : "flex flex-1 flex-col pt-2.5 sm:pt-3"}
        >
          {artwork.themes[0] && (
            <p className="text-[11px] sm:text-xs uppercase tracking-wider text-ink-faint mb-1 truncate">
              {localise(artwork.themes[0], "name", locale).value}
            </p>
          )}

          {/* Two lines of room in the grid whether the title needs them
              or not. A one-line title beside a two-line one pulled its
              medium, its price and its link a whole line above its
              neighbours', and a row of cards that each begin their text
              somewhere else reads as a fault rather than a hang. A list
              row has nothing beside it to line up with, so there it keeps
              only the height it uses. */}
          <h3
            lang={title.lang}
            className={`text-base sm:text-xl leading-snug text-ink group-hover:text-deep transition-colors line-clamp-2 ${
              isList ? "" : "min-h-[2lh]"
            }`}
          >
            {title.value}
          </h3>

          <p className="mt-1 text-xs sm:text-sm text-ink-muted line-clamp-1">
            {[medium, dimensions, artwork.year]
              .filter(Boolean)
              .join(" · ")}
          </p>

          {/* The short description, IN THE LIST ONLY.

              The list exists because a row has width the grid has not, and
              this is what that width is for: the one line that says what a
              visitor is looking at before they open it. In the grid the
              same sentence would push the price out of a card and turn a
              wall of pictures into a wall of text, which is the opposite of
              what someone scanning a gallery wants.

              Clamped at three lines rather than truncated by hand, so a
              long sentence costs a row some height and never cuts a word
              in half. Absent on a piece without one — a row that is a
              title, a medium and a price is the row we already shipped. */}
          {isList && summary && (
            <p
              lang={summary.lang}
              className="mt-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed line-clamp-3"
            >
              {summary.value}
            </p>
          )}

          {/* Editorial labels under the title, not over the photograph.
              The two rosettes already claim the image's corners, and a
              third thing stamped on a painting is a jumble sale. */}
          {artwork.badges.length > 0 && (
            <p className="mt-1.5 flex flex-wrap gap-1">
              {artwork.badges.map((badge) => (
                <BadgePill key={badge.id} badge={badge} locale={locale} />
              ))}
            </p>
          )}

          {/* The figure the eye looks for, on the same line across a row.
              A badge pill on one card and none on its neighbour used to
              set their prices a line apart; in the grid the price takes
              the floor of the text block instead, so the slack from a
              missing badge falls above it rather than between the cards. */}
          <p
            className={`text-xs sm:text-sm text-ink tabular-nums ${
              isList ? "mt-1 sm:mt-1.5" : "mt-auto pt-1 sm:pt-1.5"
            }`}
          >
            {isSold ? (
              <span className="text-ink-faint">{t("sold")}</span>
            ) : price ? (
              /* One figure, in whichever currency the visitor chose.
                 Suspended because it reads the currency cookie — see
                 the note in components/pricing/price.tsx. The rate
                 behind it is fetched once per render however many
                 cards are on the page. */
              <>
                <Suspense fallback={<PriceFallback />}>
                  <Price npr={Number(artwork.priceNpr)} locale={locale} />
                </Suspense>
                {/* The old figure beside the new one. A percentage with
                    nothing to compare it against is a claim; the two
                    prices are the evidence for it. */}
                {discount && (
                  <span className="ml-2 text-ink-faint line-through">
                    <Suspense fallback={null}>
                      <Price npr={discount.wasNpr} locale={locale} />
                    </Suspense>
                  </span>
                )}
              </>
            ) : (
              <span className="text-ink-muted">{t("priceOnRequest")}</span>
            )}
          </p>
        </div>
      </Link>

      {/*
        An action, not a dead end.

        "Price on request" and "Sold" both used to be the last word on a
        card: the visitor most interested in a piece was given a label and
        nowhere to go. Both now lead somewhere — to an enquiry for a
        price, or to a commission conversation for something already sold.

        Outside the Link above, deliberately. Nesting an interactive
        element inside an anchor is invalid HTML and gives a keyboard user
        an ambiguous target.
      */}
      {/* On the card's floor, not under whatever happened to end above
          it: a badge or a struck-through price on one card would
          otherwise leave its neighbour's link stranded higher up. */}
      <p className={isList ? "mt-2" : "mt-auto pt-2"}>
        <Link
          href={{ pathname: "/artworks/[slug]", params: { slug } }}
          /* Two lines' worth of link in the grid, for the same reason the
             title keeps two: "Commission something similar" wraps in a
             column where "View this work" does not, and the card that
             wrapped pulled its price a line above its neighbour's. The
             three pixels are this link's own padding and rule, which a
             bare `2lh` does not count. */
          className={`items-center gap-1.5 text-sm text-ink border-b border-line hover:border-ink transition-colors pb-0.5 ${
            isList
              ? "inline-flex"
              : /* Block-level, width of its text (`w-fit` keeps the rule
                   under the words rather than across the column). An
                   inline box sits on the paragraph's baseline, and a
                   wrapped one sits differently from an unwrapped one —
                   which was the last few pixels of the drift. */
                "flex w-fit min-h-[calc(2lh_+_3px)]"
          }`}
        >
          {isSold ? t("commissionSimilar") : price ? t("viewWork") : t("enquirePrice")}
          <span aria-hidden="true" className="text-ink-faint">→</span>
          {/* Names the piece for anyone listening to a list of links,
              who would otherwise hear "Enquire" twenty times. */}
          <span className="sr-only"> — {title.value}</span>
        </Link>
      </p>
    </>
  );

  /*
    LIST IS A GRID OF TWO COLUMNS, NOT A FLEX ROW.

    A flex row sizes the picture from the picture, so a landscape work and
    a portrait one beside each other give two different column widths and
    the titles down the page stop lining up. A fixed first column means
    every row starts its text at the same place, which is the only reason
    to offer a list at all.
  */
  return isList ? (
    <article className="group grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
      {figure}
      <div className="min-w-0">{details}</div>
    </article>
  ) : (
    /* Full height — grid items stretch to their row — so the link at the
       foot has a floor to be pushed down to. */
    <article className="group flex h-full flex-col">
      {figure}
      {details}
    </article>
  );
}
