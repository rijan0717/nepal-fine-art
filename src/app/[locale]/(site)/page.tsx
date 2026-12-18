import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import {
  countsByTaxonomy,
  listCategories,
  listFeatured,
  listHeroArtworks,
  listThemesWithCovers,
} from "@/lib/artworks/queries";
import { listPlaces } from "@/lib/places/queries";
import { localise, slugFor } from "@/lib/content/localise";
import { localePath } from "@/lib/seo/urls";
import type { RailItem } from "@/components/home/category-rail";
import { listPublishedPosts } from "@/lib/cms/queries";
import { getSiteSettings } from "@/lib/settings/queries";
import { ThemeCard } from "@/components/gallery/theme-card";
import {
  ArtistIntro,
  CategoryRailSection,
  JournalPreview,
  MapPreview,
  PressStrip,
  ShippingAndFraming,
} from "@/components/home/home-sections";
import { HomeReviews } from "@/components/reviews/home-reviews";
import { HeroShowcase } from "@/components/home/hero-showcase";
import { KineticBand } from "@/components/home/kinetic-band";
import { BrandMark } from "@/components/layout/brand-mark";
import { HeaderSearch } from "@/components/layout/header-search";
import { ArtworkCard } from "@/components/gallery/artwork-card";
import { ContactForm } from "@/components/forms/contact-form";
import { Reveal, Stagger, StaggerItem, Tap } from "@/components/animations";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;

  const nav = await getTranslations("nav");
  const common = await getTranslations("common");
  const contact = await getTranslations("contact");

  const [featured, themes, heroWorks, posts, categories, places, counts, settings] =
    await Promise.all([
      listFeatured(8),
      listThemesWithCovers(),
      listHeroArtworks(7),
      listPublishedPosts(),
      listCategories(),
      listPlaces(),
      countsByTaxonomy(),
      getSiteSettings(),
    ]);

  /**
   * The gallery's own details, with the message catalogue as the fallback.
   *
   * `||` and not `??`: a setting that was never written is absent, and one
   * cleared through the admin form has to behave the same way. The page
   * should not know the difference.
   */
  const detail = (key: string, fallbackKey: string) =>
    (l === "ne" ? settings[`${key}Ne`] || settings[key] : settings[key]) ||
    contact(fallbackKey);

  const contactEmail = detail("contactEmail", "emailValue");
  const contactPhone = detail("contactPhone", "phoneValue");

  /**
   * The browse rail.
   *
   * Themes first, then categories, then places — the order a visitor
   * thinks in: what it is of, what kind of thing it is, where it came
   * from. Themes bring their own cover photograph; categories and places
   * borrow one from a theme so the row is pictures the whole way along
   * rather than pictures and then blanks.
   */
  const covers = themes
    .map((theme) => theme.cover)
    .filter((cover): cover is NonNullable<typeof cover> => Boolean(cover));

  const railItems: RailItem[] = [
    ...themes.map((theme, i) => {
      const name = localise(theme, "name", l);
      return {
        label: name.value,
        lang: name.lang,
        href: localePath(l, {
          pathname: "/artworks",
          query: { theme: slugFor(theme, l) },
        }),
        count: counts.themes[theme.id] ?? 0,
        image: theme.cover ?? covers[i % Math.max(covers.length, 1)] ?? null,
      };
    }),
    ...categories.map((category, i) => {
      const name = localise(category, "name", l);
      return {
        label: name.value,
        lang: name.lang,
        href: localePath(l, {
          pathname: "/artworks",
          query: { category: slugFor(category, l) },
        }),
        count: counts.categories[category.id] ?? 0,
        image: category.coverImageUrl
          ? {
              url: category.coverImageUrl,
              blurDataUrl: null,
              focalX: 0.5,
              focalY: 0.5,
            }
          : (covers[(themes.length + i) % Math.max(covers.length, 1)] ?? null),
      };
    }),
    ...places.map((place) => {
      const name = localise(place, "name", l);
      return {
        label: name.value,
        lang: name.lang,
        href: localePath(l, {
          pathname: "/places/[slug]",
          params: { slug: slugFor(place, l) },
        }),
        // Places are the one kind that knows its own total.
        count: place.artworkCount,
        image: place.coverImageUrl
          ? { url: place.coverImageUrl, blurDataUrl: null, focalX: 0.5, focalY: 0.5 }
          : (covers[place.nameEn.length % Math.max(covers.length, 1)] ?? null),
      };
    }),
  ];

  /**
   * Press quotations.
   *
   * Empty on purpose. There are no real ones yet, and inventing praise
   * on a gallery whose whole proposition is verifiable provenance would
   * undercut the thing being sold. The section renders nothing until
   * this array has something true in it.
   */
  const press: { quote: string; source: string }[] = [];

  return (
    <>
      {/*
        The hero banner always renders with the emblem watermark, headline,
        subhead and gallery CTA; the drifting carousel below it appears once
        photographed works are available.
      */}
      <HeroShowcase
        artworks={heroWorks}
        mark={
          <BrandMark
            size={720}
            /*
              Sized to the band it sits in, not to the viewport.

              `clamp` scales it with the width between a floor and a
              ceiling, so it never shrinks to a smudge on a phone or
              grows past the headline on a wide monitor; `max-h-full`
              with `object-contain` keeps it inside the hero's own
              height, which is what it was overflowing — the roundel ran
              under the carousel and came out cropped at both ends.
            */
            variant="emblem"
            className="max-h-full w-[clamp(16rem,46vw,38rem)] object-contain"
          />
        }
      />

      <section
        aria-label={l === "ne" ? "कलाकृति खोज" : "Search artworks"}
        className="border-y border-line bg-paper-sunk/60 py-7"
      >
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {l === "ne"
                ? "संकलनमा खोज्नुहोस्"
                : "Search the collection"}
            </h2>
          </div>
          <HeaderSearch locale={l} variant="homepage" />
        </div>
      </section>

      {featured.length > 0 && (
        <section className="container-page section">
          <Reveal direction="up">
            <div className="flex items-end justify-between gap-4 mb-6 sm:mb-10">
              <h2 className="text-3xl text-ink">{nav("artworks")}</h2>
              <Link
                href="/artworks"
                className="text-sm text-ink-muted hover:text-ink underline underline-offset-4"
              >
                {common("viewAll")}
              </Link>
            </div>
          </Reveal>

          {/* The grid itself is the Stagger, so the cards remain direct
              children of it and the column layout is unchanged — an extra
              wrapper between the two would collapse the grid to one column. */}
          <Stagger className="grid gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {featured.map((artwork, i) => (
              <StaggerItem
                key={artwork.id}
                direction="up"
                /* `h-full` down both wrappers: the card is a full-height
                   column so its link rests on the row's floor, and these
                   stand between it and the grid. */
                className="h-full"
              >
                <Tap className="h-full">
                  <ArtworkCard
                    artwork={artwork}
                    locale={locale as Locale}
                    // Only the first image is a plausible LCP element, so only it
                    // gets a priority hint. Marking several defeats the purpose.
                    priority={i === 0}
                  />
                </Tap>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}

      {/* The band of claims, between the work and the painter. It is
          the sentence that carries a visitor from "these are nice" to
          "who made them", which is the question the next section
          answers. */}
      <KineticBand locale={l} />

      <ArtistIntro locale={locale as Locale} />

      <CategoryRailSection locale={l} items={railItems} />

      {themes.length > 0 && (
        <section className="container-page section">
          <Reveal direction="up" className="max-w-2xl mb-10">
            <h2 className="text-3xl text-ink" id="themes">
              {nav("themes")}
            </h2>
            <p className="mt-3 text-ink-muted">
              {locale === "ne"
                ? "विषयअनुसार हेर्नुहोस् — हिमाल, चाडपर्व, सम्पदा र दैनिक जीवन।"
                : "Browse by subject — mountains, festivals, heritage and everyday life."}
            </p>
          </Reveal>

          {/* `as="ul"` / `as="li"` because ThemeCard renders list items:
              a <div> between a <ul> and its <li> is invalid markup, and
              the browser's parser moves it, which breaks hydration. */}
          <Stagger
            as="ul"
            className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          >
            {themes.map((theme) => (
              <StaggerItem key={theme.id} as="li" direction="up">
                <Tap className="h-full">
                  <ThemeCard theme={theme} locale={locale as Locale} />
                </Tap>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}

      <MapPreview locale={locale as Locale} />

      <JournalPreview posts={posts} locale={locale as Locale} />

      <ShippingAndFraming />

      <PressStrip quotes={press} />

      {/* Buyers' own words, between the press quotes and the contact
          form: a visitor who has read what critics said and is about to
          be asked for their email is exactly who a peer's opinion is
          for. Only reviews the gallery has placed on the home page. */}
      <HomeReviews locale={l} />

      {/* Contact. On the home page rather than only behind a link: a visitor
          who has just scrolled past the work is at the point of highest
          intent, and asking them to navigate away to ask a question loses
          most of them. The form writes to the same inbox as /contact. */}
      <section id="contact" className="container-page section border-t border-line">
        {/* `items-start` and not `items-center`: these two columns are
            not a pair of blocks to be balanced against each other, they
            are a heading with its details and a form, and both start at
            the top of the section. The form carries its own surface so
            that the difference in their heights reads as two objects of
            different sizes rather than as one of them having failed to
            fill its half. */}
        <div className="grid gap-12 lg:grid-cols-2 items-start">
          {/* An alternating two-column block: the words come in from the
              left, the form from the right, so the pair reads as one
              movement rather than two things arriving separately. */}
          <Reveal direction="left" className="text-center lg:text-left">
            <h2 className="text-3xl text-ink mb-4">{contact("title")}</h2>
            <p className="text-lg text-ink-muted mb-8 max-w-md mx-auto lg:mx-0">
              {contact("lead")}
            </p>

            {/* The practical details, which were previously nowhere on
                the site. Someone deciding whether to spend a month's
                salary on a painting wants to know a real person is at a
                real address. */}
            <dl className="space-y-4 max-w-md mx-auto lg:mx-0 mb-8 text-left">
              <ContactDetail label={contact("emailLabel")}>
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-ink underline underline-offset-4 decoration-line hover:decoration-ink"
                >
                  {contactEmail}
                </a>
              </ContactDetail>
              <ContactDetail label={contact("phoneLabel")}>
                <a
                  href={`tel:${contactPhone.replace(/[^+\d]/g, "")}`}
                  className="text-ink underline underline-offset-4 decoration-line hover:decoration-ink"
                >
                  {contactPhone}
                </a>
              </ContactDetail>
              <ContactDetail label={contact("addressLabel")}>
                {detail("contactAddress", "addressValue")}
              </ContactDetail>
              <ContactDetail label={contact("hoursLabel")}>
                {detail("contactHours", "hoursValue")}
              </ContactDetail>
            </dl>

            <p className="text-sm text-ink-faint max-w-md mx-auto lg:mx-0">
              {contact("detailsNote")}
            </p>
          </Reveal>

          <Reveal direction="right" delay={0.09}>
            <div className="border border-line bg-paper-sunk p-6 sm:p-8">
              <ContactForm variant="GENERAL" />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

/** One label-and-value pair in the contact block. */
function ContactDetail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-4 text-sm">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-ink-muted">{children}</dd>
    </div>
  );
}
