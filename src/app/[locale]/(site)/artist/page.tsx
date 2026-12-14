import { Reveal, Stagger, StaggerItem, Tap } from "@/components/animations";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getArtist } from "@/lib/artist/queries";
import { routing, type Locale } from "@/i18n/routing";
import { localise } from "@/lib/content/localise";
import { listFeatured } from "@/lib/artworks/queries";
import { ArtworkCard } from "@/components/gallery/artwork-card";

export default async function ArtistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const nav = await getTranslations("nav");

  const artist = await getArtist();
  if (!artist) notFound();

  const works = await listFeatured(6);

  const name = localise(artist, "name", l);
  const bio = localise(artist, "bio", l);
  const statement = localise(artist, "statement", l);

  return (
    <div className="container-reading py-16">
      <p className="text-xs uppercase tracking-[0.2em] text-ink-faint mb-5">
        {nav("artist")}
      </p>
      <h1 lang={name.lang} className="text-5xl text-ink mb-8">
        {name.value}
      </h1>

      {/* A two-column block, so the halves arrive towards each other:
          the biography from the left, the exhibition list from the
          right. */}
      <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <Reveal direction="left" className="space-y-6 max-w-2xl">
          {bio.value && (
            <p lang={bio.lang} className="text-lg text-ink-muted leading-relaxed">
              {bio.value}
            </p>
          )}
          {statement.value && (
            <blockquote
              lang={statement.lang}
              className="border-l-2 border-accent pl-5 text-ink-muted italic"
            >
              {statement.value}
            </blockquote>
          )}
        </Reveal>

        {artist.exhibitions.length > 0 && (
          <Reveal direction="right" as="section">
            <h2 className="text-2xl text-ink mb-5">
              {l === "ne" ? "प्रदर्शनीहरू" : "Exhibitions"}
            </h2>
            <ul className="border-t border-line">
              {artist.exhibitions.map((e) => {
                const title = localise(e, "title", l);
                return (
                  <li key={e.id} className="border-b border-line py-3">
                    <p lang={title.lang} className="text-ink">
                      {title.value}
                    </p>
                    <p className="text-sm text-ink-faint">
                      {[e.venue, e.year]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        )}
      </div>

      {works.length > 0 && (
        <section className="mt-20 pt-12 border-t border-line">
          <Reveal direction="up">
            <h2 className="text-3xl text-ink mb-10">{nav("artworks")}</h2>
          </Reveal>
          <Stagger className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {works.map((artwork) => (
              <StaggerItem
                key={artwork.id}
                direction="up"
                /* `h-full` down both wrappers: the card is a full-height
                   column so its link rests on the row's floor, and these
                   stand between it and the grid. */
                className="h-full"
              >
                <Tap className="h-full">
                  <ArtworkCard artwork={artwork} locale={l} />
                </Tap>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}
    </div>
  );
}
