import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { prisma } from "@/lib/db";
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

  const artist = await prisma.artist.findFirst({
    include: { exhibitions: { orderBy: { startsAt: "desc" } } },
  });
  if (!artist) notFound();

  const bio = localise(artist, "bio", l);
  const name = localise(artist, "name", l);

  return (
    <div className="mx-auto max-w-3xl px-4 py-20">
      <h1 className="text-4xl text-ink mb-4">{t("title")}</h1>
      <p className="text-lg text-ink-muted mb-12">{t("lead")}</p>

      <section className="mb-12">
        <h2 className="text-2xl text-ink mb-4">{t("bio")}</h2>
        <p lang={name.lang} className="text-ink mb-2">{name.value}</p>
        {bio.value && (
          <p lang={bio.lang} className="text-ink-muted leading-relaxed">
            {bio.value}
          </p>
        )}
      </section>

      {artist.exhibitions.length > 0 && (
        <section className="mb-12">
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
                    {[e.venue, e.startsAt?.getFullYear()].filter(Boolean).join(" · ")}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="border-t border-line pt-8">
        <h2 className="text-2xl text-ink mb-3">{t("images")}</h2>
        <p className="text-ink-muted">{t("imagesBody")}</p>
      </section>
    </div>
  );
}
