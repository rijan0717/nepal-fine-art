import { Reveal } from "@/components/animations";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";
import { listPlaces } from "@/lib/places/queries";
import { project } from "@/lib/places/geo";
import { localise, slugFor } from "@/lib/content/localise";
import { NepalMap, type MapPin } from "@/components/places/nepal-map";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const l = locale as Locale;

  return {
    title: l === "ne" ? "नक्सा" : "Map",
    description:
      l === "ne"
        ? "कलाकृति कहाँ–कहाँबाट बनेका हुन्, नक्सामा हेर्नुहोस्।"
        : "Where the work was painted — the gallery's catalogue by place.",
    alternates: {
      canonical: localePath(l, "/map"),
      languages: {
        en: localePath("en", "/map"),
        "ne-NP": localePath("ne", "/map"),
        "x-default": "/",
      },
    },
  };
}

/**
 * Browse by place.
 *
 * The map is built on the server from the places that actually have
 * published work, so the pins are in the HTML before any script runs; the
 * client component adds the filtering and the labels.
 *
 * A place with no coordinates is not dropped — it cannot be plotted, so it
 * is listed below the map instead. Silently losing it would mean a place
 * only ever appears once someone remembers to look up its latitude.
 */
export default async function MapPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const ne = l === "ne";
  const places = await listPlaces();

  const pins: MapPin[] = [];
  const unplotted: { slug: string; name: string; lang: "en" | "ne-NP" }[] = [];

  for (const place of places) {
    const name = localise(place, "name", l);
    const slug = slugFor(place, l);
    const point = project(place.longitude, place.latitude);

    if (!point) {
      unplotted.push({ slug, name: name.value, lang: name.lang });
      continue;
    }

    pins.push({
      slug,
      name: name.value,
      nameLang: name.lang,
      province: place.province,
      district: place.district,
      artworkCount: place.artworkCount,
      x: point.x,
      y: point.y,
    });
  }

  return (
    <div className="container-page py-16">
      <h1 className="text-4xl text-ink mb-3">{ne ? "नक्सा" : "Map"}</h1>
      <p className="max-w-2xl text-ink-muted mb-10">
        {ne
          ? "कलाकृतिहरू कहाँ–कहाँबाट बनेका हुन् भन्ने अनुसार हेर्नुहोस्।"
          : "The catalogue by where the work was painted. Choose a place to see what came from there."}
      </p>

      {pins.length === 0 && unplotted.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-20 text-center text-ink-muted">
          {ne
            ? "अहिलेसम्म कुनै स्थानमा प्रकाशित कलाकृति छैन।"
            : "No place has published work against it yet."}
        </p>
      ) : (
        <NepalMap
          pins={pins}
          labels={{
            mapLabel: ne ? "स्थानहरूको नक्सा" : "Map of places",
            caption: ne
              ? "पिनहरू वास्तविक अक्षांश–देशान्तरबाट राखिएका हुन्। नेपालको सिमाना यहाँ कोरिएको छैन।"
              : "Pins are plotted from real coordinates. Nepal's border is not drawn here — a border sketched from memory would be confidently wrong, and the positions are true without it.",
            // Nepali does not inflect the noun for number here, so one
            // string covers both; English needs the plural handled, and a
            // template cannot do that, so the list says "works" and the
            // count carries the meaning.
            works: ne ? "{n} कलाकृति" : "{n} works",
            listHeading: ne ? "सबै स्थान" : "Every place",
            all: ne ? "सबै" : "All",
          }}
        />
      )}

      {unplotted.length > 0 && (
        <Reveal direction="up" as="section" className="mt-12">
          <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-3">
            {ne ? "नक्सामा नराखिएका स्थान" : "Not on the map"}
          </h2>
          <p className="text-sm text-ink-muted mb-3">
            {ne
              ? "यी स्थानका निर्देशाङ्क अझै राखिएको छैन।"
              : "These places have no coordinates recorded yet."}
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {unplotted.map((place) => (
              <li key={place.slug}>
                <Link
                  href={{
                    pathname: "/places/[slug]",
                    params: { slug: place.slug },
                  }}
                  lang={place.lang}
                  className="text-sm text-ink-muted hover:text-ink transition-colors"
                >
                  {place.name}
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      )}

      <p className="mt-12">
        <Link
          href="/places"
          className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
        >
          {ne ? "स्थानहरूको सूची हेर्नुहोस् →" : "See every place as a list →"}
        </Link>
      </p>
    </div>
  );
}
