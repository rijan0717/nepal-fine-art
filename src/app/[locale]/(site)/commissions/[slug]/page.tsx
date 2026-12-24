import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";
import { jsonLdScript } from "@/lib/seo/structured-data";
import { getCommissionWorkBySlug } from "@/lib/commissions/queries";
import { formatDimensions, localise, slugFor } from "@/lib/content/localise";
import { ProtectedImage } from "@/components/gallery/protected-image";
import { ContactChannels } from "@/components/commissions/contact-channels";

type Props = { params: Promise<{ locale: string; slug: string }> };

/**
 * NOT prerendered, deliberately.
 *
 * With Cache Components, a `generateStaticParams` that returns an empty
 * list fails the BUILD — and this collection is empty until the gallery
 * records its first commission. Prerendering a handful of portfolio pages
 * is worth very little; a deployment that cannot build because nobody has
 * added a commission yet would be worth a great deal less.
 *
 * The queries behind this page are still cached (`COMMISSIONS_TAG`, hours),
 * so the second visitor is served from cache either way. Revisit if the
 * portfolio ever becomes a primary ranking surface.
 */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const work = await getCommissionWorkBySlug(slug);
  if (!work) return {};

  const l = locale as Locale;
  const title = localise(work, "title", l);
  const seoTitle = localise(work, "seoTitle", l);
  const seoDesc = localise(work, "seoDesc", l);
  const summary = localise(work, "summary", l);

  return {
    title: seoTitle.value || title.value,
    description: seoDesc.value || summary.value || undefined,
    alternates: {
      canonical: localePath(l, {
        pathname: "/commissions/[slug]",
        params: { slug: slugFor(work, l) },
      }),
      languages: {
        en: localePath("en", {
          pathname: "/commissions/[slug]",
          params: { slug: work.slugEn },
        }),
        "ne-NP": localePath("ne", {
          pathname: "/commissions/[slug]",
          params: { slug: work.slugNe },
        }),
        "x-default": "/",
      },
    },
    openGraph: {
      type: "article",
      title: title.value,
      images: work.images[0]?.url ? [work.images[0].url] : undefined,
    },
  };
}

/**
 * One commission: what was asked for, and how it was made.
 *
 * Deliberately NOT marked up as a product. It has no price, no availability
 * and nothing to buy — `VisualArtwork` without an `Offer` is what it is, and
 * claiming otherwise would put a piece that belongs to somebody else into
 * shopping results.
 */
export default async function CommissionPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const work = await getCommissionWorkBySlug(slug);
  if (!work) notFound();

  const l = locale as Locale;
  const t = await getTranslations("commissions");

  const title = localise(work, "title", l);
  const summary = localise(work, "summary", l);
  const brief = localise(work, "brief", l);
  const process = localise(work, "process", l);
  const medium = localise(work, "medium", l);
  const credit = localise(work, "clientCredit", l);
  const dimensions = formatDimensions(work.widthCm, work.heightCm);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: title.value,
    description: summary.value || brief.value || undefined,
    artMedium: medium.value || undefined,
    dateCreated: work.year?.toString(),
    width: work.widthCm
      ? { "@type": "Distance", name: `${work.widthCm} cm` }
      : undefined,
    height: work.heightCm
      ? { "@type": "Distance", name: `${work.heightCm} cm` }
      : undefined,
    image: work.images[0]?.url,
    inLanguage: l === "ne" ? "ne-NP" : "en",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />

      <div className="container-page py-16">
        <nav aria-label="Breadcrumb" className="mb-6">
          <Link
            href="/commissions"
            className="text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
          >
            {t("backToCommissions")}
          </Link>
        </nav>

        <div className="grid gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          <div className="space-y-6">
            {work.images.map((image, i) => (
              <figure key={image.url} className="bg-paper-sunk">
                <ProtectedImage
                  src={image.url}
                  alt={(l === "ne" ? image.altNe : image.altEn) ?? title.value}
                  width={image.width ?? 1200}
                  height={image.height ?? 1500}
                  blurDataURL={image.blurDataUrl ?? undefined}
                  priority={i === 0}
                  dimWhenUnfocused={i === 0}
                  className="w-full h-auto"
                />
                {image.inSitu && (
                  <figcaption className="px-2 py-2 text-xs text-ink-faint">
                    {l === "ne" ? "ठाउँमा राखिएपछि" : "In place, after delivery"}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>

          <div className="lg:sticky lg:top-24">
            <h1 lang={title.lang} className="text-4xl text-ink mb-2">
              {title.value}
            </h1>

            <p className="text-sm text-ink-faint mb-6">
              {[
                credit.value || null,
                medium.value || null,
                dimensions,
                work.year?.toString(),
                work.weeksTaken
                  ? t("tookWeeks", { weeks: work.weeksTaken })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>

            {summary.value && (
              <p
                lang={summary.lang}
                className="text-ink-muted leading-relaxed mb-8"
              >
                {summary.value}
              </p>
            )}

            {brief.value && (
              <section className="mb-8">
                <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-2">
                  {t("whyHeading")}
                </h2>
                <p
                  lang={brief.lang}
                  className="text-ink-muted leading-relaxed whitespace-pre-line"
                >
                  {brief.value}
                </p>
              </section>
            )}

            {process.value && (
              <section className="mb-8">
                <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-2">
                  {t("howHeading")}
                </h2>
                <p
                  lang={process.lang}
                  className="text-ink-muted leading-relaxed whitespace-pre-line"
                >
                  {process.value}
                </p>
              </section>
            )}

            <div className="border-t border-line pt-6 space-y-4">
              <Link
                href="/commissions"
                className="inline-block bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
              >
                {t("send")}
              </Link>

              <ContactChannels
                locale={l}
                message={
                  l === "ne"
                    ? `नमस्ते! "${title.value}" जस्तै चित्र बनाउन सकिन्छ?`
                    : `Hello! I saw "${title.value}" and would like something similar.`
                }
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
