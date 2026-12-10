import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SoldBadge } from "@/components/gallery/sold-badge";
import { DiscountBadge } from "@/components/gallery/discount-badge";
import { BadgePill } from "@/components/gallery/badge-pill";
import { discountFor } from "@/lib/pricing/discount";
import { ArtworkViewer } from "@/components/gallery/artwork-viewer";
import { Disclosure } from "@/components/ui/disclosure";
import { ScaleVisualiser } from "@/components/gallery/scale-visualiser";
import { NarrationPlayer } from "@/components/gallery/narration-player";
// Aliased: the record type and the component that renders it want the
// same name, and the component is the one a call site says out loud.
import {
  listRelated,
  type ArtworkDetail as ArtworkRecord,
} from "@/lib/artworks/queries";
import { absoluteUrl } from "@/lib/seo/urls";
import {
  formatDimensions,
  formatNpr,
  localise,
  slugFor,
} from "@/lib/content/localise";
import { ArtworkCard } from "@/components/gallery/artwork-card";
import { ArtworkActions } from "@/components/gallery/artwork-actions";
import { artworkJsonLd } from "@/lib/seo/structured-data";
import { contactChannels, whatsappLink } from "@/lib/contact/channels";
import { getSiteSettings } from "@/lib/settings/queries";
import { WhatsAppFloat } from "@/components/gallery/whatsapp-float";
import { Price, PriceFallback } from "@/components/pricing/price";
import { ReviewSection } from "@/components/reviews/review-section";
import { SuggestNepali } from "@/components/translations/suggest-nepali";
import {
  WishlistSlot,
  WishlistSlotFallback,
} from "@/components/account/wishlist-slot";

type ArtworkImage = ArtworkRecord["images"][number];

/**
 * An artwork, as a visitor sees it.
 *
 * LIFTED OUT OF THE PAGE SO THERE IS ONLY ONE OF IT. The admin needs to
 * show an editor what a piece will look like before it is published, and
 * the only preview worth having is the real page — a second, simplified
 * rendering would agree with the shop on the day it was written and drift
 * from it every week after. Both routes now render this, inside the same
 * storefront chrome, from the same record.
 *
 * The ONLY difference a preview makes is `preview`, and all it does is
 * withhold the structured data: telling Google about a work that is still
 * a draft is the one thing a preview must not do.
 */
export async function ArtworkDetail({
  artwork,
  locale: l,
  preview = false,
}: {
  artwork: ArtworkRecord;
  locale: Locale;
  /** Rendered from the admin, for a work that may not be published. */
  preview?: boolean;
}) {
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

  /**
   * The chat button, and the sentence it opens the conversation with.
   *
   * The title and the address of the page are in the message because the
   * alternative is a gallery reading "is this still available?" with no
   * way to know which piece "this" is. Both are already public — this is
   * a link the visitor can read before they send it.
   */
  const channels = contactChannels(await getSiteSettings());
  const whatsappHref = channels.whatsapp
    ? whatsappLink(
        channels.whatsapp,
        l === "ne"
          ? `नमस्ते! म "${title.value}" को बारेमा सोध्न चाहन्छु। ${absoluteUrl(l, {
              pathname: "/artworks/[slug]",
              params: { slug: slugFor(artwork, l) },
            })}`
          : `Hello! I have a question about "${title.value}". ${absoluteUrl(l, {
              pathname: "/artworks/[slug]",
              params: { slug: slugFor(artwork, l) },
            })}`,
      )
    : null;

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
      {/* Never in a preview: a draft must not be described to a search
          engine, and a preview URL is not where the work will live. */}
      {!preview && (
        <script
          type="application/ld+json"
          // Generated server side from the record, never from rendered
          // markup, so it cannot drift from what is actually sold.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(artworkJsonLd(artwork, l)),
          }}
        />
      )}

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
                  <SoldBadge locale={l} className="block w-28 shrink-0" />
                  <p className="text-sm text-ink-muted max-w-xs">
                    {l === "ne"
                      ? "यो कलाकृति बिक्री भइसकेको छ। यस्तै काम अर्डर गर्न सकिन्छ।"
                      : "This piece has found its collector. A similar work can be commissioned."}
                  </p>
                </div>
              ) : (
                /*
                  A FLEX ROW, NOT A LINE OF TEXT.

                  The rosette used to be an `inline-block` inside the
                  price paragraph. At 56px inside a 2xl line box it grew
                  the line it sat on and overlapped the heading above and
                  the buy button below — and on a narrow screen it wrapped
                  onto a line of its own with the struck-through price
                  stranded beside it. Laid out as a row that wraps as a
                  whole, the figure, what it was and the saving stay
                  together at any width and nothing climbs out of its box.
                */
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  {price ? (
                    /* The selected currency, and only that. The rupee
                       amount is still in the element's title, because it
                       is what will actually be charged. */
                    <>
                      <p className="text-2xl text-ink tabular-nums">
                        <Suspense fallback={<PriceFallback />}>
                          <Price npr={Number(artwork.priceNpr)} locale={l} />
                        </Suspense>
                      </p>
                      {discount && (
                        <>
                          <p className="text-lg text-ink-faint line-through tabular-nums">
                            <Suspense fallback={null}>
                              <Price npr={discount.wasNpr} locale={l} />
                            </Suspense>
                          </p>
                          <DiscountBadge
                            percent={discount.percent}
                            locale={l}
                            className="block h-12 w-12 shrink-0"
                          />
                        </>
                      )}
                    </>
                  ) : (
                    <p className="text-xl text-ink-muted">
                      {t("priceOnRequest")}
                    </p>
                  )}
                </div>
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

      {/* Outside the page container, because it is fixed to the viewport
          and a transformed ancestor would make `fixed` resolve against
          that ancestor instead. */}
      {whatsappHref && (
        <WhatsAppFloat
          href={whatsappHref}
          labels={
            l === "ne"
              ? {
                  button: "ह्वाट्सएपमा कुरा गर्नुहोस्",
                  greeting: "आज हामी तपाईंलाई कसरी सहयोग गर्न सक्छौं?",
                  title: "ह्वाट्सएप च्याट",
                  subtitle: "तुरुन्तै सम्पर्क गर्नुहोस्",
                  body: "यो कलाकृतिबारे केही सोध्नु छ? हाम्रो टोलीसँग सिधै ह्वाट्सएपमा कुरा गर्नुहोस्।",
                  cta: "च्याट सुरु गर्नुहोस्",
                  close: "बन्द गर्नुहोस्",
                }
              : {
                  button: "Chat with us on WhatsApp",
                  greeting: "How may we help you today?",
                  title: "WhatsApp chat",
                  subtitle: "Connect with us instantly",
                  body: "Questions about this piece? Chat with our team directly on WhatsApp.",
                  cta: "Start chat",
                  close: "Close",
                }
          }
        />
      )}
    </>
  );
}
