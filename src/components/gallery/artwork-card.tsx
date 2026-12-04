import { ProtectedImage } from "./protected-image";
import { ApproxUsd } from "@/components/pricing/approx-usd";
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
}: {
  artwork: ArtworkListItem;
  locale: Locale;
  priority?: boolean;
}) {
  const t = await getTranslations("artwork");

  const title = localise(artwork, "title", locale);
  const slug = slugFor(artwork, locale);
  const price = formatNpr(artwork.priceNpr, locale);
  const dimensions = formatDimensions(artwork.widthCm, artwork.heightCm);
  const medium = localise(artwork, "medium", locale).value;
  const image = artwork.images[0];
  const alt = image ? localise(image, "alt", locale).value : "";
  const isSold = artwork.status === "SOLD";

  return (
    <article className="group">
      <Link
        href={{ pathname: "/artworks/[slug]", params: { slug } }}
        className="block"
      >
        <div
          data-artwork-figure
          className="relative aspect-[4/5] bg-paper-deep overflow-hidden"
        >
          {image ? (
            <ProtectedImage
              src={image.url}
              alt={alt}
              fill
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
              placeholder={image.blurDataUrl ? "blur" : "empty"}
              blurDataURL={image.blurDataUrl ?? undefined}
              priority={priority}
              focalX={image.focalX}
              focalY={image.focalY}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            />
          ) : (
            // No photograph yet. An empty tone rather than a broken icon, so
            // a part-catalogued gallery still looks intentional.
            <div className="absolute inset-0 bg-paper-deep" aria-hidden="true" />
          )}

          {isSold && (
            <span className="absolute top-3 left-3 bg-paper/95 text-sold text-xs px-2 py-1">
              {t("sold")}
            </span>
          )}
        </div>

        <div className="pt-3">
          {artwork.themes[0] && (
            <p className="text-xs uppercase tracking-wider text-ink-faint mb-1">
              {localise(artwork.themes[0], "name", locale).value}
            </p>
          )}

          <h3
            lang={title.lang}
            className="text-xl text-ink group-hover:text-deep transition-colors"
          >
            {title.value}
          </h3>

          <p className="mt-1 text-sm text-ink-muted">
            {[medium, dimensions, artwork.year]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <p className="mt-1.5 text-sm text-ink tabular-nums">
            {isSold ? (
              <span className="text-ink-faint">{t("sold")}</span>
            ) : price ? (
              <>
                {price}
                {/* The rate is fetched once per render, however many
                    cards are on the page — see lib/pricing/fx.ts. */}
                <ApproxUsd
                  npr={Number(artwork.priceNpr)}
                  locale={locale}
                  className="ml-2 text-xs"
                />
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
      <p className="mt-2">
        <Link
          href={{ pathname: "/artworks/[slug]", params: { slug } }}
          className="inline-flex items-center gap-1.5 text-sm text-ink border-b border-line hover:border-ink transition-colors pb-0.5"
        >
          {isSold ? t("commissionSimilar") : price ? t("viewWork") : t("enquirePrice")}
          <span aria-hidden="true" className="text-ink-faint">→</span>
          {/* Names the piece for anyone listening to a list of links,
              who would otherwise hear "Enquire" twenty times. */}
          <span className="sr-only"> — {title.value}</span>
        </Link>
      </p>
    </article>
  );
}
