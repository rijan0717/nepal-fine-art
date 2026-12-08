import { Reveal, Stagger, StaggerItem, Tap } from "@/components/animations";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";
import { listPlaces } from "@/lib/places/queries";
import { localise, slugFor } from "@/lib/content/localise";
import { PROVINCES } from "@/lib/shipping/nepal";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const l = locale as Locale;

  return {
    title: l === "ne" ? "स्थानहरू" : "Places",
    description:
      l === "ne"
        ? "कलाकृतिहरू बनेका स्थानहरू — प्रदेशअनुसार।"
        : "The places this work was painted, province by province.",
    alternates: {
      canonical: localePath(l, "/places"),
      languages: {
        en: localePath("en", "/places"),
        "ne-NP": localePath("ne", "/places"),
        "x-default": "/",
      },
    },
  };
}

/**
 * Places, grouped by province.
 *
 * Province names come from `lib/shipping/nepal.ts` rather than being written
 * again here. They are already bilingual there and already the list the
 * checkout validates against, and two lists of Nepal's provinces in one
 * codebase would eventually disagree.
 *
 * A place whose stored province matches nothing in that list still appears,
 * under its own heading, rather than vanishing from the page.
 */
export default async function PlacesPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const ne = l === "ne";
  const places = await listPlaces();

  // Grouped in the canonical province order, west to east as the list
  // declares them, with anything unrecognised collected at the end.
  const known = PROVINCES.map((province) => ({
    heading: ne ? province.nameNe : province.nameEn,
    headingLang: (ne ? "ne-NP" : "en") as "en" | "ne-NP",
    places: places.filter((p) => p.province === province.nameEn),
  })).filter((group) => group.places.length > 0);

  const recognised = new Set<string>(PROVINCES.map((p) => p.nameEn));
  const others = places.filter(
    (p) => !p.province || !recognised.has(p.province),
  );

  const groups = [
    ...known,
    ...(others.length > 0
      ? [
          {
            heading: ne ? "अन्य" : "Elsewhere",
            headingLang: (ne ? "ne-NP" : "en") as "en" | "ne-NP",
            places: others,
          },
        ]
      : []),
  ];

  return (
    <div className="container-page py-16">
      <h1 className="text-4xl text-ink mb-3">{ne ? "स्थानहरू" : "Places"}</h1>
      <p className="max-w-2xl text-ink-muted mb-6">
        {ne
          ? "कलाकृतिहरू बनेका स्थानहरू। कुनै स्थान छान्नुहोस् र त्यहाँका कामहरू हेर्नुहोस्।"
          : "Where the work was painted. Choose a place to see what came from there."}
      </p>
      <p className="mb-12">
        <Link
          href="/map"
          className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
        >
          {ne ? "नक्सामा हेर्नुहोस् →" : "See them on the map →"}
        </Link>
      </p>

      {groups.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-20 text-center text-ink-muted">
          {ne
            ? "अहिलेसम्म कुनै स्थानमा प्रकाशित कलाकृति छैन।"
            : "No place has published work against it yet."}
        </p>
      ) : (
        <div className="space-y-12">
          {groups.map((group) => (
            <section key={group.heading}>
              <Reveal direction="up">
                <h2
                  lang={group.headingLang}
                  className="text-xs uppercase tracking-wider text-ink-faint mb-4"
                >
                  {group.heading}
                </h2>
              </Reveal>
              <Stagger
                as="ul"
                className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3"
              >
                {group.places.map((place) => {
                  const name = localise(place, "name", l);
                  const description = localise(place, "description", l);
                  return (
                    <StaggerItem key={place.id} as="li" direction="up">
                      <Tap className="h-full">
                      <Link
                        href={{
                          pathname: "/places/[slug]",
                          params: { slug: slugFor(place, l) },
                        }}
                        className="block border border-line p-6 h-full hover:border-ink-faint transition-colors"
                      >
                        <h3 lang={name.lang} className="text-2xl text-ink mb-1">
                          {name.value}
                        </h3>
                        {place.district && (
                          <p lang="en" className="text-xs text-ink-faint mb-2">
                            {place.district}
                          </p>
                        )}
                        {description.value && (
                          <p
                            lang={description.lang}
                            className="text-sm text-ink-muted mb-3"
                          >
                            {description.value}
                          </p>
                        )}
                        <p className="text-xs text-ink-faint tabular-nums">
                          {ne
                            ? `${place.artworkCount} कलाकृति`
                            : place.artworkCount === 1
                              ? "1 work"
                              : `${place.artworkCount} works`}
                        </p>
                      </Link>
                      </Tap>
                    </StaggerItem>
                  );
                })}
              </Stagger>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
