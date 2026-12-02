import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { locales, routing, type Locale } from "@/i18n/routing";
import { getArtworkBySlug, listAllSlugs, listRelated } from "@/lib/artworks/queries";
import {
  formatDimensions,
  formatNpr,
  localise,
  slugFor,
} from "@/lib/content/localise";
import { ArtworkCard } from "@/components/gallery/artwork-card";
import { artworkJsonLd } from "@/lib/seo/structured-data";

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
      canonical: `/${locale}/artworks/${slugFor(artwork, l)}`,
      languages: {
        en: `/en/artworks/${artwork.slugEn}`,
        "ne-NP": `/ne/kalakriti/${artwork.slugNe}`,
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
    artwork.themes.map((x) => x.themeId),
  );

  const specs = [
    [t("medium"), artwork.medium],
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

      <div className="mx-auto max-w-7xl px-4 py-12">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-ink-muted">
          <Link href="/artworks" className="hover:text-ink underline underline-offset-4">
            {common("backToGallery")}
          </Link>
        </nav>

        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          {/* Images */}
          <div className="space-y-4">
            {artwork.images.length > 0 ? (
              artwork.images.map((image, i) => {
                const alt = localise(image, "alt", l).value;
                return (
                  <div
                    key={image.id}
                    className="relative bg-paper-deep"
                    style={{
                      aspectRatio:
                        image.width && image.height
                          ? `${image.width} / ${image.height}`
                          : "4 / 5",
                    }}
                  >
                    <Image
                      src={image.url}
                      alt={alt || title.value}
                      fill
                      sizes="(min-width: 1024px) 60vw, 100vw"
                      placeholder={image.blurDataUrl ? "blur" : "empty"}
                      blurDataURL={image.blurDataUrl ?? undefined}
                      priority={i === 0}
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
                {localise(artwork.themes[0].theme, "name", l).value}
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
              {onLoan && !isSold && (
                <p className="mt-2 text-sm text-accent">
                  {l === "ne"
                    ? "यो कलाकृति हाल प्रदर्शनीमा छ।"
                    : "This piece is currently on loan to an exhibition."}
                </p>
              )}
            </div>

            <div className="space-y-3">
              {canBuy && (
                <button
                  type="button"
                  className="w-full bg-ink text-paper px-6 py-3.5 text-sm hover:bg-deep transition-colors"
                >
                  {t("addToCart")}
                </button>
              )}

              {/* Sold pieces are the gallery's best-ranking pages. Rather than
                  dead-ending the visitor they offer a commission and a
                  waitlist, turning a closed sale into a lead
                  (proposal section 5.1). */}
              {isSold ? (
                <>
                  <Link
                    href="/commissions"
                    className="block w-full border border-ink text-ink px-6 py-3.5 text-sm text-center hover:bg-ink hover:text-paper transition-colors"
                  >
                    {t("commissionSimilar")}
                  </Link>
                  <button
                    type="button"
                    className="w-full border border-line-strong text-ink-muted px-6 py-3.5 text-sm hover:border-ink hover:text-ink transition-colors"
                  >
                    {t("notifyMe")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="w-full border border-line-strong text-ink px-6 py-3.5 text-sm hover:border-ink transition-colors"
                >
                  {t("enquire")}
                </button>
              )}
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
