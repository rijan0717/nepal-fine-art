import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { locales, routing, type Locale } from "@/i18n/routing";
import { getArtworkBySlug, listAllSlugs } from "@/lib/artworks/queries";
import { localePath } from "@/lib/seo/urls";
import { localise, slugFor } from "@/lib/content/localise";
import { ArtworkDetail } from "@/components/gallery/artwork-detail";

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
    description: seoDesc.value || story.value.slice(0, 155) || undefined,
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

/**
 * Thin on purpose.
 *
 * Everything a visitor sees lives in `components/gallery/artwork-detail`,
 * because the admin's preview renders the same component from the same
 * record — see the note there. This route owns only what is specific to
 * the PUBLIC address: which works are prerendered, the canonical and the
 * hreflang pair.
 */
export default async function ArtworkPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const artwork = await getArtworkBySlug(slug);
  if (!artwork) notFound();

  return <ArtworkDetail artwork={artwork} locale={l} />;
}
