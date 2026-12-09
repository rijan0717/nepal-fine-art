import { SoldBadge } from "@/components/gallery/sold-badge";
import { DiscountBadge } from "@/components/gallery/discount-badge";
import { BadgePill } from "@/components/gallery/badge-pill";
import { discountFor } from "@/lib/pricing/discount";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ArtworkViewer } from "@/components/gallery/artwork-viewer";
import { Disclosure } from "@/components/ui/disclosure";
import { ScaleVisualiser } from "@/components/gallery/scale-visualiser";
import { NarrationPlayer } from "@/components/gallery/narration-player";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { locales, routing, type Locale } from "@/i18n/routing";
import { getArtworkBySlug, listAllSlugs, listRelated, type ArtworkDetail } from "@/lib/artworks/queries";
import { localePath } from "@/lib/seo/urls";

type ArtworkImage = ArtworkDetail["images"][number];
import {
  formatDimensions,
  formatNpr,
  localise,
  slugFor,
} from "@/lib/content/localise";
import { ArtworkCard } from "@/components/gallery/artwork-card";
import { ArtworkActions } from "@/components/gallery/artwork-actions";
import { artworkJsonLd } from "@/lib/seo/structured-data";
import { Price, PriceFallback } from "@/components/pricing/price";
import { ReviewSection } from "@/components/reviews/review-section";
import { SuggestNepali } from "@/components/translations/suggest-nepali";
import {
  WishlistSlot,
  WishlistSlotFallback,
} from "@/components/account/wishlist-slot";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

/**
 * Prerenders every published artwork in both locales.
 *
 * These pages are the gallery's main SEO surface and they change only when an
 * editor saves, so they should be static HTML rather than rendered per
 * request. Artworks published after a build still resolve on demand and are
 * then cached, so the catalogue never needs a redeploy to grow.
 */
export async function generateStaticParams() {
  const artworks = await listAllSlugs();
  return locales.flatMap((locale) =>
    artworks.map((a) => ({
      locale,
      slug: locale === "ne" ? a.slugNe : a.slugEn,
    })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const artwork = await getArtworkBySlug(slug);
  if (!artwork) return {};

  const l = locale as Locale;
  const title = localise(artwork, "title", l);
  const seoTitle = localise(artwork, "seoTitle", l);
  const seoDesc = localise(artwork, "seoDesc", l);
  const story = localise(artwork, "story", l);

  return {
    title: seoTitle.value || title.value,
    description:
      seoDesc.value || story.value.slice(0, 155) || undefined,
    alternates: {
      // Built through `localePath` rather than written out: the Nepali
      // canonical is /ne/kalakriti/…, not /ne/artworks/…, and English now
      // carries no prefix at all.
      canonical: localePath(l, {
        pathname: "/artworks/[slug]",
        params: { slug: slugFor(artwork, l) },
      }),
      languages: {
        en: localePath("en", {
          pathname: "/artworks/[slug]",
          params: { slug: artwork.slugEn },
        }),
        "ne-NP": localePath("ne", {
          pathname: "/artworks/[slug]",
          params: { slug: artwork.slugNe },
        }),
        "x-default": "/",
      },
    },
    openGraph: {
      type: "article",
      title: title.value,
      images: artwork.images[0]?.url ? [artwork.images[0].url] : undefined,
    },
  };
}

export default async function ArtworkPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const artwork = await getArtworkBySlug(slug);
  if (!artwork) notFound();

  const t = await getTranslations("artwork");
  const common = await getTranslations("common");
  const g = await getTranslations("gallery");

  const title = localise(artwork, "title", l);
  const story = localise(artwork, "story", l);
  const price = formatNpr(artwork.priceNpr, l);
  const dimensions = formatDimensions(artwork.widthCm, artwork.heightCm);
  const isSold = artwork.status === "SOLD";
  const discount = discountFor(artwork.priceNpr, artwork.compareAtNpr);
  const isAvailable = artwork.status === "AVAILABLE";

  // A piece on loan to an exhibition is physically unavailable even when its
  // status says otherwise (proposal section 10.5, rule 8).
  const onLoan = artwork.physicalLocation === "ON_LOAN";
  const canBuy = isAvailable && !onLoan && artwork.priceNpr !== null;

  const related = await listRelated(
    artwork.id,
    artwork.themes.map((x: { id: string }) => x.id),
  );

  const specs = [
    [t("medium"), localise(artwork, "medium", l).value],
    [t("dimensions"), dimensions],
    [t("year"), artwork.year?.toString()],
    [
      t("place"),
      artwork.place ? localise(artwork.place, "name", l).value : null,
    ],
  ].filter(([, v]) => Boolean(v)) as [string, string][];

  return (
    <>
      <script
        type="application/ld+json"
        // Structured data is generated server side from the record, never
        // from rendered markup, so it cannot drift from what is actually sold.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(artworkJsonLd(artwork, l)),
        }}
      />

      <div className="container-page py-12">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-ink-muted">
          <Link href="/artworks" className="hover:text-ink underline underline-offset-4">
            {common("backToGallery")}
          </Link>
        </nav>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
          {/* Images. One large view with a rail of thumbnails: stacking
              every photograph vertically pushed the price and the buy
              button a screen and a half down on any piece with four. */}
          <ArtworkViewer
            title={title.value}
            orientation={artwork.orientation}
            dimensions={{ widthCm: artwork.widthCm, heightCm: artwork.heightCm }}
            /* On the photograph, not beside the price. They describe the
               piece, so they belong on it — and unlike a card, this image
               has its corners free: the sold rosette and the discount
               rosette both sit with the figure in the details column. */
            overlay={artwork.badges.map((badge) => (
              <BadgePill
                key={badge.id}
                badge={badge}
                locale={l}
                className="drop-shadow-[0_2px_6px_rgba(28,25,23,0.35)]"
              />
            ))}
            images={artwork.images.map((image: ArtworkImage) => ({
              id: String(image.id),
              url: image.url,
              thumbUrl: image.thumbUrl ?? null,
              alt: localise(image, "alt", l).value,
              blurDataUrl: image.blurDataUrl ?? null,
              width: image.width ?? null,
              height: image.height ?? null,
              focalX: image.focalX,
              focalY: image.focalY,
            }))}
            labels={{
              gallery: l === "ne" ? "यस कलाकृतिका तस्बिरहरू" : "Views of this work",
              view: l === "ne" ? "तस्बिर" : "View",
              previous: l === "ne" ? "अघिल्लो तस्बिर" : "Previous image",
              next: l === "ne" ? "अर्को तस्बिर" : "Next image",
              viewInFrame: l === "ne" ? "फ्रेममा हेर्नुहोस्" : "View in frame",
              viewInCanvas: l === "ne" ? "क्यानभासमा हेर्नुहोस्" : "View in canvas",
            }}
          />

          {/* Details */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            {artwork.themes[0] && (
              <p className="text-xs uppercase tracking-wider text-ink-faint mb-3">
                {localise(artwork.themes[0], "name", l).value}
              </p>
            )}

            <h1 lang={title.lang} className="text-4xl text-ink mb-2">
              {title.value}
            </h1>
            <p className="text-ink-muted mb-8">
              {localise(artwork.artist, "name", l).value}
            </p>

            <div className="mb-8">
              {isSold ? (
                /* The stamp, not the word. "Sold" set as grey text sat
                   exactly where a price goes and read as a price, which
                   on a gallery that keeps sold work on the site forever
                   is the one thing that must be unmistakable. */
                <div className="flex items-center gap-4">
                  <SoldBadge locale={l} className="block h-20 w-20 shrink-0" />
                  <p className="text-sm text-ink-muted max-w-xs">
                    {l === "ne"
                      ? "यो कलाकृति बिक्री भइसकेको छ। यस्तै काम अर्डर गर्न सकिन्छ।"
                      : "This piece has found its collector. A similar work can be commissioned."}
                  </p>
                </div>
              ) : (
                <p className="text-2xl text-ink tabular-nums">
                  {price ? (
                    /* The selected currency, and only that. The rupee
                       amount is still in the element's title, because it
                       is what will actually be charged. */
                    <>
                      <Suspense fallback={<PriceFallback />}>
                        <Price npr={Number(artwork.priceNpr)} locale={l} />
                      </Suspense>
                      {discount && (
                        <>
                          <span className="ml-3 text-lg text-ink-faint line-through">
                            <Suspense fallback={null}>
                              <Price npr={discount.wasNpr} locale={l} />
                            </Suspense>
                          </span>
                          <DiscountBadge
                            percent={discount.percent}
                            locale={l}
                            className="ml-3 inline-block h-14 w-14 align-middle"
                          />
                        </>
                      )}
                    </>
                  ) : (
                    <span className="text-ink-muted text-xl">
                      {t("priceOnRequest")}
                    </span>
                  )}
                </p>
              )}
              {onLoan && !isSold && (
                <p className="mt-2 text-sm text-accent-ink">
                  {l === "ne"
                    ? "यो कलाकृति हाल प्रदर्शनीमा छ।"
                    : "This piece is currently on loan to an exhibition."}
                </p>
              )}
            </div>

            <ArtworkActions
              artworkId={artwork.id}
              isSold={isSold}
              canBuy={canBuy}
              isPriceOnRequest={artwork.priceNpr === null}
              slug={slugFor(artwork, l)}
              titleEn={artwork.titleEn}
              titleNe={artwork.titleNe}
              priceNpr={artwork.priceNpr?.toString() ?? null}
              imageUrl={artwork.images[0]?.url ?? null}
            />

            {/* Suspended on purpose: it reads the session cookie, and an
                unsuspended cookie read here would stop this page — the
                gallery's main SEO surface — being prerendered. */}
            <div className="mt-3">
              <Suspense fallback={<WishlistSlotFallback />}>
                <WishlistSlot
                  artworkId={artwork.id}
                  item={{
                    artworkId: artwork.id,
                    slug: slugFor(artwork, l),
                    titleEn: artwork.titleEn,
                    titleNe: artwork.titleNe,
                    priceNpr: artwork.priceNpr?.toString() ?? null,
                    imageUrl: artwork.images[0]?.url ?? null,
                  }}
                />
              </Suspense>
            </div>

            {/*
              Everything below the buy button, collapsed.

              Native <details>, so it opens with no JavaScript and is
              announced correctly — see components/ui/disclosure.tsx. The
              specifications start open because they are what a buyer
              checks first; the rest is there when it is wanted and out of
              the way when it is not.
            */}
            <div className="mt-10 border-t border-line">
              {specs.length > 0 && (
                <Disclosure title={t("medium")} defaultOpen>
                  <dl>
                    {specs.map(([label, value]) => (
                      <div
                        key={label}
                        className="flex justify-between gap-4 border-b border-line py-2.5 last:border-0"
                      >
                        <dt className="text-ink-faint">{label}</dt>
                        <dd className="text-ink text-right">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </Disclosure>
              )}

              {(artwork.audioNarrationEnUrl ||
                artwork.audioNarrationNeUrl) && (
                <Disclosure title={g("narrationTitle")}>
                  <NarrationPlayer
                    locale={l}
                    englishUrl={artwork.audioNarrationEnUrl}
                    nepaliUrl={artwork.audioNarrationNeUrl}
                  />
                </Disclosure>
              )}

              {/* Only where the record carries both measurements — a scale
                  drawing built from one of them would be a guess presented
                  as a fact. */}
              {artwork.widthCm && artwork.heightCm && (
                <Disclosure title={g("scaleTitle")}>
                  <ScaleVisualiser
                    widthCm={Number(artwork.widthCm)}
                    heightCm={Number(artwork.heightCm)}
                    imageUrl={artwork.images[0]?.thumbUrl ?? artwork.images[0]?.url ?? null}
                    title={title.value}
                  />
                </Disclosure>
              )}

              {story.value && (
                <Disclosure title={t("story")}>
                  <p lang={story.lang} className="whitespace-pre-line">
                    {story.value}
                  </p>

                  {/*
                    Only when a Nepali reader is being shown English, which
                    is what `isFallback` means. On the English page there is
                    nothing to suggest, and on a translated Nepali page the
                    invitation would read as a complaint about work already
                    done.
                  */}
                  {story.isFallback && (
                    <SuggestNepali
                      kind="artwork"
                      entityId={artwork.id}
                      field="story"
                      sourceText={story.value}
                    />
                  )}
                </Disclosure>
              )}

              <Disclosure title={t("certificate")}>
                <p>
                  {l === "ne"
                    ? "हरेक मौलिक कलाकृतिसँगै मौलिकताको प्रमाणपत्र पठाइन्छ, जसको कोड यही वेबसाइटमा जाँच्न सकिन्छ।"
                    : "Every original ships with a certificate of authenticity carrying a code you can check on this site at any time."}
                </p>
                <p className="mt-3">
                  <Link
                    href="/verify"
                    className="underline underline-offset-4 hover:text-ink transition-colors"
                  >
                    {l === "ne" ? "प्रमाणपत्र जाँच्नुहोस्" : "Verify a certificate"}
                  </Link>
                </p>
              </Disclosure>

              <Disclosure
                title={l === "ne" ? "ढुवानी र फिर्ता" : "Delivery and returns"}
              >
                <p>
                  {l === "ne"
                    ? "भुक्तानी पुष्टि भएको दुई कार्य दिनभित्र प्याक गरिन्छ। नबिग्रिएको कलाकृति १४ दिनभित्र फिर्ता गर्न सकिन्छ।"
                    : "Packed within two working days of payment being confirmed, wrapped in acid-free tissue and boxed. An undamaged work may be returned within 14 days of delivery."}
                </p>
                <p className="mt-3 flex flex-wrap gap-x-5">
                  <Link
                    href={{ pathname: "/policies/[slug]", params: { slug: "delivery" } }}
                    className="underline underline-offset-4 hover:text-ink transition-colors"
                  >
                    {l === "ne" ? "डेलिभरी नीति" : "Delivery policy"}
                  </Link>
                  <Link
                    href={{ pathname: "/policies/[slug]", params: { slug: "returns" } }}
                    className="underline underline-offset-4 hover:text-ink transition-colors"
                  >
                    {l === "ne" ? "फिर्ता नीति" : "Returns policy"}
                  </Link>
                </p>
              </Disclosure>
            </div>
          </div>
        </div>

        {/* Reads the session cookie to know whether to offer the form,
            so it is suspended — outside a boundary it would stop this
            page being prerendered, and the gallery's SEO depends on
            these pages staying static. */}
        <Suspense fallback={null}>
          <ReviewSection artworkId={artwork.id} locale={l} />
        </Suspense>

        {related.length > 0 && (
          <section className="mt-20 pt-12 border-t border-line">
            <h2 className="text-2xl text-ink mb-6 sm:mb-10">{t("relatedWorks")}</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4">
              {related.map((item) => (
                <ArtworkCard key={item.id} artwork={item} locale={l} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
