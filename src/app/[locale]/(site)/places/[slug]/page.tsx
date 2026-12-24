import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { locales, routing, type Locale } from "@/i18n/routing";
import { localePath, SITE_URL } from "@/lib/seo/urls";
import { jsonLdScript } from "@/lib/seo/structured-data";
import { getPlaceBySlug, listAllPlaces } from "@/lib/places/queries";
import { listArtworks } from "@/lib/artworks/queries";
import { localise, slugFor } from "@/lib/content/localise";
import { ArtworkCard } from "@/components/gallery/artwork-card";

type Props = { params: Promise<{ locale: string; slug: string }> };

const SHOWN = 12;

export async function generateStaticParams() {
  const places = await listAllPlaces();
  return locales.flatMap((locale) =>
    places.map((place) => ({
      locale,
      slug: locale === "ne" ? place.slugNe : place.slugEn,
    })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const place = await getPlaceBySlug(slug);
  if (!place) return {};

  const l = locale as Locale;
  const name = localise(place, "name", l);
  const description = localise(place, "description", l);

  return {
    title: name.value,
    description:
      description.value ||
      (l === "ne"
        ? `${name.value}बाट बनेका कलाकृतिहरू।`
        : `Artwork painted at ${name.value}.`),
    alternates: {
      canonical: localePath(l, {
        pathname: "/places/[slug]",
        params: { slug: slugFor(place, l) },
      }),
      languages: {
        en: localePath("en", {
          pathname: "/places/[slug]",
          params: { slug: place.slugEn },
        }),
        "ne-NP": localePath("ne", {
          pathname: "/places/[slug]",
          params: { slug: place.slugNe },
        }),
        "x-default": "/",
      },
    },
  };
}

/**
 * One place, and the work painted there.
 *
 * `Place` structured data with real coordinates where they exist. This is
 * the one page on the site where a geographic entity is the subject, and
 * marking it up is what connects "paintings of Phewa Lake" to the lake
 * itself rather than to a string that happens to appear in a caption.
 *
 * The grid is capped and followed by a link into the gallery's own place
 * filter, which already paginates. Rebuilding pagination here would be a
 * second implementation of something that exists.
 */
export default async function PlacePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const place = await getPlaceBySlug(slug);
  if (!place) notFound();

  const l = locale as Locale;
  const ne = l === "ne";
  const name = localise(place, "name", l);
  const description = localise(place, "description", l);
  const placeSlug = slugFor(place, l);

  const { items, total } = await listArtworks(
    { place: placeSlug },
    { take: SHOWN },
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Place",
    "@id": `${SITE_URL}${localePath(l, {
      pathname: "/places/[slug]",
      params: { slug: placeSlug },
    })}`,
    name: name.value,
    description: description.value || undefined,
    address: place.district
      ? {
          "@type": "PostalAddress",
          addressRegion: place.province ?? undefined,
          addressLocality: place.district,
          addressCountry: "NP",
        }
      : undefined,
    geo:
      place.latitude !== null && place.longitude !== null
        ? {
            "@type": "GeoCoordinates",
            latitude: place.latitude,
            longitude: place.longitude,
          }
        : undefined,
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
            href="/places"
            className="text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
          >
            {ne ? "← स्थानहरू" : "← Places"}
          </Link>
        </nav>

        <h1 lang={name.lang} className="text-4xl text-ink mb-2">
          {name.value}
        </h1>

        {(place.district || place.province) && (
          <p lang="en" className="text-sm text-ink-faint mb-6">
            {[place.district, place.province].filter(Boolean).join(", ")}
          </p>
        )}

        {description.value && (
          <p
            lang={description.lang}
            className="max-w-2xl text-ink-muted leading-relaxed mb-10"
          >
            {description.value}
          </p>
        )}

        <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-6">
          {ne ? "यहाँका कलाकृतिहरू" : "Work from here"}
        </h2>

        {items.length === 0 ? (
          <div className="border border-line bg-paper px-6 py-16 text-center">
            <p className="text-ink-muted mb-6">
              {ne
                ? "यस स्थानका कलाकृति अहिले प्रकाशित छैनन्।"
                : "Nothing from this place is published yet."}
            </p>
            <Link
              href="/artworks"
              className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
            >
              {ne ? "सबै कलाकृति" : "See every work"}
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-x-6 gap-y-12 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((artwork, i) => (
                <ArtworkCard
                  key={artwork.id}
                  artwork={artwork}
                  locale={l}
                  priority={i === 0}
                />
              ))}
            </div>

            {total > items.length && (
              <p className="mt-12">
                <Link
                  href={{ pathname: "/artworks", query: { place: placeSlug } }}
                  className="border border-line px-6 py-3 text-sm text-ink hover:border-ink transition-colors"
                >
                  {ne
                    ? `सबै ${total} कलाकृति हेर्नुहोस्`
                    : `See all ${total} works from here`}
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
