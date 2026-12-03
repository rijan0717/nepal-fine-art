import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CheckoutForm } from "@/components/checkout/checkout-form";

/** Localised, so the browser tab reads the visitor's language rather than
 *  English on a Nepali page. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("title"),
    // Nothing here is the same twice and none of it is for a crawler.
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("checkout");

  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-4xl text-ink mb-2">{t("title")}</h1>
      <p className="text-sm text-ink-muted mb-10">{t("lead")}</p>
      <CheckoutForm />
    </div>
  );
}
