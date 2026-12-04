import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { getPublishedPage } from "@/lib/cms/queries";
import { ContentBody } from "@/components/cms/content-body";
import { ContentCarousel } from "@/components/cms/content-carousel";
import { absoluteUrl, localePath } from "@/lib/seo/urls";
import { isReservedSlug } from "@/lib/cms/slug";

/**
 * CMS pages, at the root: /about-the-studio, /ne/about-the-studio.
 *
 * This is the catch-all, so it sits below every real route — Next matches
 * static segments before dynamic ones, so /artworks and /cart still reach
 * their own pages. What it DOES change is that an unmatched path now costs
 * a database lookup before it 404s. The reserved list is checked first so
 * the obvious ones short-circuit, and so a page can never be created that
 * shadows a real route.
 */

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale) || isReservedSlug(slug)) return {};

  const page = await getPublishedPage(slug);
  if (!page) return {};

  const l = locale as Locale;

  return {
    title: page.title,
    description: page.excerpt || undefined,
    alternates: {
      canonical: localePath(l, { pathname: "/[slug]", params: { slug } }),
    },
    openGraph: {
      type: "article",
      title: page.title,
      description: page.excerpt || undefined,
      url: absoluteUrl(l, { pathname: "/[slug]", params: { slug } }),
      images: page.featuredImage ? [page.featuredImage] : undefined,
    },
  };
}

export default async function CmsPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Cheaper than a query, and it guarantees this route can never shadow a
  // real one even if a page slipped past validation on the way in.
  if (isReservedSlug(slug)) notFound();

  setRequestLocale(locale);

  const page = await getPublishedPage(slug);
  if (!page) notFound();

  return (
    <article className="container-reading py-16">
      <h1 className="text-4xl text-ink mb-10">{page.title}</h1>

      {/*
        One slideshow, starting with the featured image.

        The extra images used to sit in a grid BELOW the body, which
        put them after the words they illustrate and made them read as
        leftovers. Here they are where a reader meets them: with the
        picture at the top, one swipe away.
      */}
      <ContentCarousel
        images={[
          ...(page.featuredImage
            ? [{ url: page.featuredImage, alt: "" }]
            : []),
          ...page.gallery,
        ]}
        label={page.title}
      />

      <ContentBody html={page.body} />
    </article>
  );
}

/**
 * Rendered per request.
 *
 * The slug is only known at request time and the content comes from the
 * CMS database, so there is nothing to prerender. Declaring it here is
 * what the rest of this app's dynamic routes do, and it is what keeps the
 * prerender pass from complaining about `params`.
 */
export const instant = false;
