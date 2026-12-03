import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { ContactForm } from "@/components/forms/contact-form";

export default async function CommissionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("commissions");

  return (
    <div className="mx-auto max-w-3xl px-4 py-20">
      <h1 className="text-4xl text-ink mb-4">{t("title")}</h1>
      <p className="text-lg text-ink-muted mb-10 leading-relaxed">{t("lead")}</p>
      <ContactForm variant="COMMISSION" />
    </div>
  );
}
