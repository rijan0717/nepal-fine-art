import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { TrackForm } from "@/components/checkout/track-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("trackTitle"),
    // The form is public but there is nothing here for an index to hold on to.
    robots: { index: false, follow: true },
  };
}

export default async function TrackPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("checkout");

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-4xl text-ink mb-2">{t("trackTitle")}</h1>
      <p className="text-sm text-ink-muted mb-10">{t("trackLead")}</p>
      <TrackForm />
    </div>
  );
}
