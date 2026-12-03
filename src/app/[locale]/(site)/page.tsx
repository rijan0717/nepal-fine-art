import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import {
  listFeatured,
  listHeroArtworks,
  listThemes,
} from "@/lib/artworks/queries";
import { HeroShowcase } from "@/components/home/hero-showcase";
import { localise, slugFor } from "@/lib/content/localise";
import { ArtworkCard } from "@/components/gallery/artwork-card";
import { ContactForm } from "@/components/forms/contact-form";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("site");
  const nav = await getTranslations("nav");
  const common = await getTranslations("common");
  const contact = await getTranslations("contact");
  const about = await getTranslations("about");

  const [featured, themes, heroWorks] = await Promise.all([
    listFeatured(6),
    listThemes(),
    listHeroArtworks(7),
  ]);

  return (
    <>
      {/*
        The hero is the sliding wall of work when there are photographs to
        show, and the typographic version when there are not.

        Not a decorative fallback: a catalogue part-way through photography
        would otherwise render an empty black band as the first thing on
        the page. The text hero is a complete opening in its own right, so
        the site never looks broken while the images are being made.
      */}
      {heroWorks.length > 0 ? (
        <HeroShowcase artworks={heroWorks} />
      ) : (
      <section className="mx-auto max-w-7xl px-4 pt-20 pb-16">
        <p className="text-xs uppercase tracking-[0.2em] text-ink-faint mb-5">
          {/* Brand name — Latin in every locale. */}
          <span lang="en">{t("tagline")}</span>
        </p>
        <h1 className="text-5xl md:text-6xl max-w-4xl text-ink">{t("name")}</h1>
        <p className="mt-6 max-w-2xl text-lg text-ink-muted">
          {t("description")}
        </p>
        <Link
          href="/artworks"
          className="mt-10 inline-block bg-ink text-paper px-7 py-3.5 text-sm hover:bg-deep transition-colors"
        >
          {nav("artworks")}
        </Link>
      </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 border-t border-line">
          <div className="flex items-end justify-between gap-4 mb-10">
            <h2 className="text-3xl text-ink">{nav("artworks")}</h2>
            <Link
              href="/artworks"
              className="text-sm text-ink-muted hover:text-ink underline underline-offset-4"
            >
              {common("viewAll")}
            </Link>
          </div>

          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((artwork, i) => (
              <ArtworkCard
                key={artwork.id}
                artwork={artwork}
                locale={locale as Locale}
                // Only the first image is a plausible LCP element, so only it
                // gets a priority hint. Marking several defeats the purpose.
                priority={i === 0}
              />
            ))}
          </div>
        </section>
      )}

      {themes.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 border-t border-line">
          <h2 className="text-3xl text-ink mb-3" id="themes">{nav("themes")}</h2>
          <p className="max-w-2xl text-ink-muted mb-10">
            {locale === "ne"
              ? "विषयअनुसार हेर्नुहोस् — हिमाल, चाडपर्व, सम्पदा र दैनिक जीवन।"
              : "Browse by subject — mountains, festivals, heritage and everyday life."}
          </p>

          <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {themes.map((theme) => {
              const name = localise(theme, "name", locale as Locale);
              const description = localise(
                theme,
                "description",
                locale as Locale,
              );
              return (
                <li key={theme.id}>
                  <Link
                    href={{
                      pathname: "/artworks",
                      query: { theme: slugFor(theme, locale as Locale) },
                    }}
                    className="block border border-line p-5 hover:border-ink-faint transition-colors h-full"
                  >
                    <span
                      lang={name.lang}
                      className="block text-xl text-ink mb-1"
                    >
                      {name.value}
                    </span>
                    {description.value && (
                      <span
                        lang={description.lang}
                        className="block text-sm text-ink-muted"
                      >
                        {description.value}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Contact. On the home page rather than only behind a link: a visitor
          who has just scrolled past the work is at the point of highest
          intent, and asking them to navigate away to ask a question loses
          most of them. The form writes to the same inbox as /contact. */}
      <section
        id="contact"
        className="mx-auto max-w-7xl px-4 py-16 border-t border-line"
      >
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl text-ink mb-4">{contact("title")}</h2>
            <p className="text-lg text-ink-muted mb-6 max-w-md">
              {contact("lead")}
            </p>
            <p className="text-sm text-ink-faint max-w-md">
              {about("visitBody")}
            </p>
          </div>

          <div>
            <ContactForm variant="GENERAL" />
          </div>
        </div>
      </section>
    </>
  );
}
