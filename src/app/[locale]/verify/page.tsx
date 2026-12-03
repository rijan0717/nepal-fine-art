import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { VerifyForm } from "@/components/certificates/verify-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "verify" });
  return {
    title: t("title"),
    description: t("lead"),
    // Indexable, unlike the individual certificate pages: this is where
    // someone holding a card starts, and it gives nothing away.
    alternates: { canonical: "/verify" },
  };
}

export default async function VerifyIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("verify");

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-4xl text-ink mb-2">{t("title")}</h1>
      <p className="text-ink-muted mb-10">{t("lead")}</p>
      <VerifyForm />
    </div>
  );
}
