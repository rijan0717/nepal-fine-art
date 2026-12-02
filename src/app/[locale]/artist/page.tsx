import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { prisma } from "@/lib/db";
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

  const artist = await prisma.artist.findFirst({
    include: { exhibitions: { orderBy: { startsAt: "desc" } } },
  });
  if (!artist) notFound();

  const works = await listFeatured(6);

  const name = localise(artist, "name", l);
  const bio = localise(artist, "bio", l);
  const statement = localise(artist, "statement", l);

  return (
    <div className="mx-auto max-w-7xl px-4 py-16">
      <p className="text-xs uppercase tracking-[0.2em] text-ink-faint mb-5">
        {nav("artist")}
      </p>
      <h1 lang={name.lang} className="text-5xl text-ink mb-8">
        {name.value}
      </h1>

      <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6 max-w-2xl">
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
        </div>

        {artist.exhibitions.length > 0 && (
          <section>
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
                      {[e.venue, e.startsAt?.getFullYear()]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {works.length > 0 && (
        <section className="mt-20 pt-12 border-t border-line">
          <h2 className="text-3xl text-ink mb-10">{nav("artworks")}</h2>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {works.map((artwork) => (
              <ArtworkCard key={artwork.id} artwork={artwork} locale={l} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
