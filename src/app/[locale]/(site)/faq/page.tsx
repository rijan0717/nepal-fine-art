import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { jsonLdScript } from "@/lib/seo/structured-data";
import { listFaqs } from "@/lib/faq/queries";
import { FaqAccordion } from "@/components/faq/faq-accordion";

/**
 * FAQ with `FAQPage` structured data (proposal sections 8.1 and 8.4).
 *
 * The answers are written to be self-contained, because this is the
 * content most likely to be quoted directly by an AI answer engine.
 * "Yes, we ship worldwide" is useless lifted out of context; the full
 * sentence is not.
 *
 * The copy now lives in the database and is edited at /admin/faqs. It
 * used to be a constant in this file, and that constant is kept as
 * lib/faq/fallback.ts — served whenever the collection is empty, so
 * this page is never blank on an environment nobody has seeded.
 *
 * The structured data is built from the SAME list the accordion
 * renders, so the two cannot drift. Every answer is in the HTML whether
 * or not its question is open: a crawler should not have to click.
 */
export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const t = await getTranslations("faq");
  const items = await listFaqs(l);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: l === "ne" ? "ne-NP" : "en",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />

      <div className="container-reading py-20">
        <h1 className="text-4xl text-ink mb-12">{t("title")}</h1>
        <FaqAccordion items={items} locale={l} />
      </div>
    </>
  );
}
