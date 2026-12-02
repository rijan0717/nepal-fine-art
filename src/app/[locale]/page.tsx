import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-24">
      <h1 className="text-5xl max-w-3xl">{t("name")}</h1>
      <p className="mt-4 text-xl text-ink-muted">{t("tagline")}</p>
      <p className="mt-6 max-w-prose text-ink-muted">{t("description")}</p>

      <Link
        href="/artworks"
        className="mt-10 inline-block bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
      >
        {nav("artworks")}
      </Link>
    </div>
  );
}
