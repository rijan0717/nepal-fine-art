import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { ContactForm } from "@/components/forms/contact-form";
import { SplitPanel } from "@/components/layout/split-panel";
import { SocialLinks } from "@/components/layout/social-links";

/**
 * The same shape as sign in and sign up: form left, paintings right.
 *
 * `max-w-md` rather than the `max-w-sm` the auth forms sit at — this one
 * carries a message textarea, and a box that small is uncomfortable to
 * write more than a sentence in.
 */
export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("contact");

  return (
    <SplitPanel locale={locale as Locale} measure="max-w-md">
      <div className="text-center mb-8">
        {/* 36px, with the display face's wide capitals; the lead beneath it
            at 18px, which is where a sans stops being small print. */}
        <h1 className="text-4xl text-ink mb-3">
          {t("title")}
        </h1>
        <p className="text-lg text-ink-muted">{t("lead")}</p>
      </div>
      <ContactForm variant="GENERAL" />

      {/* Under the form, not above it: the form is the channel that
          produces a record the gallery can work from, and the icons are
          for people who would rather not fill one in. */}
      <SocialLinks locale={locale as Locale} className="mt-8 pt-6 border-t border-line justify-center" />
    </SplitPanel>
  );
}
