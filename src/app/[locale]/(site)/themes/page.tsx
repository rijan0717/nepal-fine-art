import { Stagger, StaggerItem, Tap } from "@/components/animations";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { listThemes } from "@/lib/artworks/queries";
import { localise, slugFor } from "@/lib/content/localise";

export default async function ThemesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const nav = await getTranslations("nav");
  const themes = await listThemes();

  return (
    <div className="container-page py-16">
      <h1 className="text-4xl text-ink mb-3">{nav("themes")}</h1>
      <p className="max-w-2xl text-ink-muted mb-12">
        {l === "ne"
          ? "विषयअनुसार हेर्नुहोस् — हिमाल, चाडपर्व, सम्पदा र दैनिक जीवन।"
          : "Browse by subject — mountains, festivals, heritage and everyday life."}
      </p>

      <Stagger as="ul" className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {themes.map((theme) => {
          const name = localise(theme, "name", l);
          const description = localise(theme, "description", l);
          return (
            <StaggerItem key={theme.id} as="li" direction="up">
              <Tap className="h-full">
              <Link
                href={{
                  pathname: "/artworks",
                  query: { theme: slugFor(theme, l) },
                }}
                className="block border border-line p-6 hover:border-ink-faint transition-colors h-full"
              >
                <h2 lang={name.lang} className="text-2xl text-ink mb-2">
                  {name.value}
                </h2>
                {description.value && (
                  <p lang={description.lang} className="text-sm text-ink-muted">
                    {description.value}
                  </p>
                )}
              </Link>
              </Tap>
            </StaggerItem>
          );
        })}
      </Stagger>
    </div>
  );
}
