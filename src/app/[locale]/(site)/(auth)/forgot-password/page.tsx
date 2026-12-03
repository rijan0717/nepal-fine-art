import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { ForgotPasswordForm } from "@/components/auth/reset-forms";

export const metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Nothing on this page is personalised — the form posts to a server action
  // and the response is the same for everyone — so it prerenders statically,
  // which it cannot do without this.
  setRequestLocale(locale);

  const t = await getTranslations("auth");

  return (
    <div className="container-reading max-w-sm py-20">
      <h1 className="text-3xl text-ink mb-2">{t("forgotTitle")}</h1>
      <p className="text-sm text-ink-muted mb-8">{t("forgotLead")}</p>
      <ForgotPasswordForm />
    </div>
  );
}
