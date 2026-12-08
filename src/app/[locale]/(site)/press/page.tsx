import { Reveal } from "@/components/animations";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getArtist } from "@/lib/artist/queries";
import { routing, type Locale } from "@/i18n/routing";
import { localise } from "@/lib/content/localise";

export default async function PressPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const t = await getTranslations("press");

  const artist = await getArtist();
  if (!artist) notFound();

  const bio = localise(artist, "bio", l);
  const name = localise(artist, "name", l);

  return (
    <div className="container-reading py-20">
      <h1 className="text-4xl text-ink mb-4">{t("title")}</h1>
      <p className="text-lg text-ink-muted mb-12">{t("lead")}</p>

      <Reveal direction="up" as="section" className="mb-12">
        <h2 className="text-2xl text-ink mb-4">{t("bio")}</h2>
        <p lang={name.lang} className="text-ink mb-2">{name.value}</p>
        {bio.value && (
          <p lang={bio.lang} className="text-ink-muted leading-relaxed">
            {bio.value}
          </p>
        )}
      </Reveal>

      {artist.exhibitions.length > 0 && (
        <Reveal direction="up" as="section" className="mb-12">
          <h2 className="text-2xl text-ink mb-4">
            {l === "ne" ? "प्रदर्शनीहरू" : "Exhibitions"}
          </h2>
          <ul className="border-t border-line">
            {artist.exhibitions.map((e) => {
              const title = localise(e, "title", l);
              return (
                <li key={e.id} className="border-b border-line py-3">
                  <span lang={title.lang} className="text-ink">{title.value}</span>
                  <span className="text-sm text-ink-faint ml-2">
                    {[e.venue, e.year].filter(Boolean).join(" · ")}
                  </span>
                </li>
              );
            })}
          </ul>
        </Reveal>
      )}

      <Reveal direction="up" as="section" className="border-t border-line pt-8">
        <h2 className="text-2xl text-ink mb-3">{t("images")}</h2>
        <p className="text-ink-muted">{t("imagesBody")}</p>
      </Reveal>
    </div>
  );
}
