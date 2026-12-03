import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { getPublishedPost } from "@/lib/cms/queries";
import { ContentBody, ContentGallery } from "@/components/cms/content-body";
import { absoluteUrl, localePath } from "@/lib/seo/urls";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const post = await getPublishedPost(slug);
  // A draft and a missing post produce the same empty metadata, so a
  // crawler that guesses a slug learns nothing about unpublished work.
  if (!post) return {};

  const l = locale as Locale;

  return {
    title: post.title,
    description: post.excerpt || undefined,
    alternates: {
      canonical: localePath(l, { pathname: "/blog/[slug]", params: { slug } }),
    },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt || undefined,
      url: absoluteUrl(l, { pathname: "/blog/[slug]", params: { slug } }),
      publishedTime: post.publishedAt?.toISOString(),
      images: post.featuredImage ? [post.featuredImage] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const post = await getPublishedPost(slug);
  if (!post) notFound();

  const ne = locale === "ne";
  const dates = new Intl.DateTimeFormat(ne ? "ne-NP" : "en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <article className="mx-auto max-w-3xl px-4 py-16">
      <nav aria-label="Breadcrumb" className="mb-8">
        <Link
          href="/blog"
          className="text-sm text-ink-muted hover:text-ink underline underline-offset-4"
        >
          {ne ? "पत्रिकामा फर्कनुहोस्" : "Back to the journal"}
        </Link>
      </nav>

      <header className="mb-10">
        {post.publishedAt && (
          <p className="text-xs uppercase tracking-wider text-ink-faint mb-3">
            <time dateTime={post.publishedAt.toISOString()}>
              {dates.format(post.publishedAt)}
            </time>
          </p>
        )}
        <h1 className="text-4xl text-ink">{post.title}</h1>
      </header>

      {post.featuredImage && (
        <div className="relative aspect-[3/2] bg-paper-deep mb-10">
          <Image
            src={post.featuredImage}
            alt=""
            fill
            sizes="(min-width: 768px) 768px, 100vw"
            priority
            className="object-cover"
          />
        </div>
      )}

      <ContentBody html={post.body} />

      <ContentGallery images={post.gallery} />

      {post.tags.length > 0 && (
        <footer className="mt-12 border-t border-line pt-6">
          <h2 className="sr-only">{ne ? "ट्यागहरू" : "Tags"}</h2>
          <ul className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <li key={tag}>
                <Link
                  href={{ pathname: "/blog", query: { tag } }}
                  className="inline-block border border-line px-3 py-1.5 text-sm text-ink-muted hover:border-ink-faint transition-colors"
                >
                  {tag}
                </Link>
              </li>
            ))}
          </ul>
        </footer>
      )}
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
