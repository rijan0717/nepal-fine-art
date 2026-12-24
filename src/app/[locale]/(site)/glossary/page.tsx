import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { localePath, SITE_URL } from "@/lib/seo/urls";
import { jsonLdScript } from "@/lib/seo/structured-data";
import {
  GROUP_LABELS,
  definition,
  groupedGlossary,
} from "@/lib/glossary/terms";
import {
  GlossaryList,
  type GlossaryEntry,
} from "@/components/glossary/glossary-list";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const l = locale as Locale;

  return {
    title: l === "ne" ? "शब्दकोश" : "Glossary",
    description:
      l === "ne"
        ? "पौभा, थाङ्का, लोक्ता, जात्रा र विक्रम सम्वत्जस्ता शब्दको अर्थ — नेपाली कलाको शब्दावली।"
        : "Paubha, thangka, lokta, jatra, Bikram Sambat — the words this gallery uses, explained.",
    alternates: {
      canonical: localePath(l, "/glossary"),
      languages: {
        en: localePath("en", "/glossary"),
        "ne-NP": localePath("ne", "/glossary"),
        "x-default": "/",
      },
    },
  };
}

/**
 * The glossary page.
 *
 * `DefinedTermSet` structured data, for the same reason the FAQ carries
 * `FAQPage`: these are definitional answers, and marking them up is what
 * lets a search or answer engine quote one without inventing it.
 *
 * Each term carries its own `@id` anchor, so an artwork page can link
 * straight to "paubha" rather than to the top of a long list.
 */
export default async function GlossaryPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const ne = l === "ne";
  const groups = groupedGlossary();

  const entries: GlossaryEntry[] = groups.flatMap((group) =>
    group.terms.map((term) => {
      const def = definition(term, l);
      return {
        slug: term.slug,
        term: term.termEn,
        devanagari: term.devanagari,
        definition: def.text,
        definitionLang: def.lang,
        group: group.group,
        groupLabel: GROUP_LABELS[group.group][l],
      };
    }),
  );

  const pageUrl = `${SITE_URL}${localePath(l, "/glossary")}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": pageUrl,
    name: ne ? "नेपाली कलाको शब्दकोश" : "Glossary of Nepali art",
    inLanguage: ne ? "ne-NP" : "en",
    hasDefinedTerm: entries.map((entry) => ({
      "@type": "DefinedTerm",
      "@id": `${pageUrl}#${entry.slug}`,
      name: entry.term,
      alternateName: entry.devanagari,
      description: entry.definition,
      inDefinedTermSet: pageUrl,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />

      <div className="container-reading py-20">
        <h1 className="text-4xl text-ink mb-3">
          {ne ? "शब्दकोश" : "Glossary"}
        </h1>
        <p className="text-ink-muted mb-10 max-w-2xl">
          {ne
            ? "यस ग्यालरीका विवरणमा आउने नेपाली कला र संस्कृतिका शब्दहरूको अर्थ।"
            : "The words this gallery uses in its captions, and what each one means. Nepali art has its own vocabulary, and flattening it into “traditional painting” would lose most of what the work is about."}
        </p>

        <GlossaryList
          entries={entries}
          labels={{
            filterLabel: ne ? "शब्द खोज्नुहोस्" : "Find a term",
            filterPlaceholder: ne ? "जस्तै: पौभा" : "e.g. paubha",
            noMatch: ne
              ? "त्यस्तो शब्द भेटिएन।"
              : "No term matches that.",
            clear: ne ? "हटाउनुहोस्" : "Clear",
            counted: ne ? "{total} मध्ये {shown} शब्द" : "{shown} of {total} terms",
          }}
        />
      </div>
    </>
  );
}
