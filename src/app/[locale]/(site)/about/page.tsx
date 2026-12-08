import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Reveal, Tap } from "@/components/animations";
import { routing } from "@/i18n/routing";

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("about");
  const nav = await getTranslations("nav");

  return (
    <div className="container-reading py-20">
      <h1 className="text-4xl text-ink mb-6">{t("title")}</h1>
      <p className="text-xl text-ink-muted mb-8 leading-relaxed">{t("lead")}</p>
      <p className="text-ink-muted leading-relaxed mb-12">{t("body")}</p>

      {/* The title and lead above are left to the page transition in
          template.tsx — they are on screen before anything scrolls, and
          revealing them as well would animate them twice. From here down
          is below the fold on a phone, which is what Reveal is for. */}
      <Reveal direction="up" as="section" className="border-t border-line pt-8">
        <h2 className="text-2xl text-ink mb-3">{t("visit")}</h2>
        <p className="text-ink-muted mb-6">{t("visitBody")}</p>
        <Tap inline>
          <Link
            href="/contact"
            className="inline-block bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
          >
            {nav("contact")}
          </Link>
        </Tap>
      </Reveal>
    </div>
  );
}
