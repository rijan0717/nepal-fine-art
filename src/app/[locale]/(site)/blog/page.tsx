import { Stagger, StaggerItem, Tap } from "@/components/animations";
import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { listPublishedPosts, listPublishedTags } from "@/lib/cms/queries";

export const metadata: Metadata = {
  title: "Journal",
  description:
    "Writing from the studio: the places, festivals and traditions behind the work.",
  alternates: { canonical: "/blog" },
};

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tag?: string }>;
};

/**
 * The blog index.
 *
 * Only published posts, filtered in the query rather than in the template
 * — see the note in queries.ts. The tag filter is a plain link so each
 * filtered view is crawlable and shareable, matching how the gallery's
 * theme filter works.
 */
export default async function BlogIndexPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const ne = locale === "ne";

  return (
    <div className="container-page py-16">
      <h1 className="text-4xl text-ink mb-2">{ne ? "पत्रिका" : "Journal"}</h1>
      <p className="text-ink-muted mb-10">
        {ne
          ? "स्टुडियोबाट लेखहरू — कलाकृतिभित्रका ठाउँ, चाडपर्व र परम्परा।"
          : "Writing from the studio: the places, festivals and traditions behind the work."}
      </p>

      {/* Only the results depend on the query string, so the heading above
          stays static and this streams in. */}
      <Suspense fallback={<p className="text-ink-faint">Loading…</p>}>
        <Posts searchParams={searchParams} ne={ne} />
      </Suspense>
    </div>
  );
}

async function Posts({
  searchParams,
  ne,
}: {
  searchParams: Promise<{ tag?: string }>;
  ne: boolean;
}) {
  const { tag } = await searchParams;
  const [posts, tags] = await Promise.all([
    listPublishedPosts(tag),
    listPublishedTags(),
  ]);

  const dates = new Intl.DateTimeFormat(ne ? "ne-NP" : "en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <>
      {tags.length > 0 && (
        <nav
          aria-label={ne ? "ट्यागअनुसार छान्नुहोस्" : "Filter by tag"}
          className="mb-10"
        >
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link
                href="/blog"
                aria-current={!tag ? "true" : undefined}
                className={pill(!tag)}
              >
                {ne ? "सबै" : "All"}
              </Link>
            </li>
            {tags.map((t) => (
              <li key={t}>
                <Link
                  href={{ pathname: "/blog", query: { tag: t } }}
                  aria-current={tag === t ? "true" : undefined}
                  className={pill(tag === t)}
                >
                  {t}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {posts.length === 0 ? (
        <p className="border border-line p-12 text-center text-ink-muted">
          {tag
            ? ne
              ? "यो ट्यागमा केही छैन।"
              : "Nothing tagged that yet."
            : ne
              ? "अहिलेसम्म केही प्रकाशित छैन।"
              : "Nothing published yet."}
        </p>
      ) : (
        <Stagger as="ul" className="grid gap-10 sm:grid-cols-2">
          {posts.map((post) => (
            <StaggerItem key={post.slug} as="li" direction="up">
              <Tap>
              <article>
                <Link
                  href={{ pathname: "/blog/[slug]", params: { slug: post.slug } }}
                  className="group block"
                >
                  <div className="relative aspect-[3/2] bg-paper-deep overflow-hidden mb-4">
                    {post.featuredImage && (
                      <Image
                        src={post.featuredImage}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 45vw, 90vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    )}
                  </div>

                  {post.publishedAt && (
                    <p className="text-xs uppercase tracking-wider text-ink-faint mb-1">
                      {dates.format(post.publishedAt)}
                    </p>
                  )}

                  <h2 className="text-2xl text-ink mb-2">{post.title}</h2>
                  <p className="text-sm text-ink-muted">{post.excerpt}</p>
                </Link>

                {post.tags.length > 0 && (
                  <p className="mt-3 text-xs text-ink-faint">
                    {post.tags.join(" · ")}
                  </p>
                )}
              </article>
              </Tap>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </>
  );
}

function pill(active: boolean): string {
  return `inline-block border px-3 py-1.5 text-sm transition-colors ${
    active
      ? "border-ink text-ink"
      : "border-line text-ink-muted hover:border-ink-faint"
  }`;
}
