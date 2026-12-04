import type { Metadata } from "next";
import { Suspense } from "react";
import { ProtectedImage } from "@/components/gallery/protected-image";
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
import { ApproxUsd } from "@/components/pricing/approx-usd";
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

  const title = localise(artwork, "title", l);
  const story = localise(artwork, "story", l);
  const price = formatNpr(artwork.priceNpr, l);
  const dimensions = formatDimensions(artwork.widthCm, artwork.heightCm);
  const isSold = artwork.status === "SOLD";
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

        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          {/* Images */}
          <div className="space-y-4">
            {artwork.images.length > 0 ? (
              artwork.images.map((image: ArtworkImage, i: number) => {
                const alt = localise(image, "alt", l).value;
                return (
                  <div
                    key={image.id}
                    data-artwork-figure
                    className="relative bg-paper-deep"
                    style={{
                      aspectRatio:
                        image.width && image.height
                          ? `${image.width} / ${image.height}`
                          : "4 / 5",
                    }}
                  >
                    {/* The full-size view, so this is the one that dims
                        when the tab loses focus. */}
                    <ProtectedImage
                      src={image.url}
                      alt={alt || title.value}
                      fill
                      sizes="(min-width: 1024px) 60vw, 100vw"
                      placeholder={image.blurDataUrl ? "blur" : "empty"}
                      blurDataURL={image.blurDataUrl ?? undefined}
                      priority={i === 0}
                      dimWhenUnfocused
                      className="object-contain"
                    />
                  </div>
                );
              })
            ) : (
              <div className="aspect-[4/5] bg-paper-deep" aria-hidden="true" />
            )}
          </div>

          {/* Details */}
          <div className="lg:sticky lg:top-8 lg:self-start">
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

            {specs.length > 0 && (
              <dl className="border-t border-line mb-8">
                {specs.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 border-b border-line py-2.5 text-sm"
                  >
                    <dt className="text-ink-faint">{label}</dt>
                    <dd className="text-ink text-right">{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mb-8">
              <p className="text-2xl text-ink tabular-nums">
                {isSold ? (
                  <span className="text-ink-faint">{t("sold")}</span>
                ) : price ? (
                  price
                ) : (
                  <span className="text-ink-muted text-xl">
                    {t("priceOnRequest")}
                  </span>
                )}
              </p>
              {!isSold && artwork.priceNpr !== null && (
                <p className="mt-1 text-sm">
                  <ApproxUsd npr={Number(artwork.priceNpr)} locale={l} />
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
            <div className="mt-4">
              <Suspense fallback={<WishlistSlotFallback />}>
                <WishlistSlot artworkId={artwork.id} />
              </Suspense>
            </div>

            <p className="mt-6 text-xs text-ink-faint">{t("certificate")}</p>
          </div>
        </div>

        {story.value && (
          <section className="mt-20 max-w-2xl">
            <h2 className="text-2xl text-ink mb-4">{t("story")}</h2>
            <p lang={story.lang} className="text-ink-muted leading-relaxed">
              {story.value}
            </p>

            {/*
              Only when a Nepali reader is being shown English, which is
              what `isFallback` means. On the English page there is nothing
              to suggest, and on a translated Nepali page the invitation
              would read as a complaint about work already done.
            */}
            {story.isFallback && (
              <SuggestNepali
                kind="artwork"
                entityId={artwork.id}
                field="story"
                sourceText={story.value}
              />
            )}
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-20 pt-12 border-t border-line">
            <h2 className="text-2xl text-ink mb-10">{t("relatedWorks")}</h2>
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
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
