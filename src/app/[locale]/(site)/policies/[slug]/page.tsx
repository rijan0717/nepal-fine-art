import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { locales, routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";
import {
  POLICIES,
  findPolicy,
  hasEnglishFallback,
  policyBody,
  policyHeading,
  policyIntro,
} from "@/lib/legal/policies";

type Props = { params: Promise<{ locale: string; slug: string }> };

/** Six pages in two languages, all static. The slug is shared across
 *  locales, so the pairing needs no per-locale lookup. */
export function generateStaticParams() {
  return locales.flatMap((locale) =>
    POLICIES.map((policy) => ({ locale, slug: policy.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const policy = findPolicy(slug);
  if (!policy) return {};

  const l = locale as Locale;
  const intro = policyIntro(policy, l);

  return {
    title: intro.title,
    description: intro.summary,
    alternates: {
      canonical: localePath(l, { pathname: "/policies/[slug]", params: { slug } }),
      languages: {
        en: localePath("en", { pathname: "/policies/[slug]", params: { slug } }),
        "ne-NP": localePath("ne", {
          pathname: "/policies/[slug]",
          params: { slug },
        }),
        "x-default": "/",
      },
    },
  };
}

/**
 * One policy.
 *
 * Two notices can appear above the text, and both are there because the
 * honest version of this page is more useful than a confident one: that the
 * policy has not yet been through legal review, and that a Nepali reader is
 * being shown English terms. Neither is decoration — remove them by fixing
 * what they describe.
 */
export default async function PolicyPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const policy = findPolicy(slug);
  if (!policy) notFound();

  const l = locale as Locale;
  const ne = l === "ne";
  const intro = policyIntro(policy, l);
  const englishBody = hasEnglishFallback(policy, l);

  return (
    <div className="container-reading py-20">
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/policies"
          className="text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
        >
          {ne ? "← नीति तथा सर्तहरू" : "← Policies"}
        </Link>
      </nav>

      <h1 className="text-4xl text-ink mb-3">{intro.title}</h1>
      <p className="text-ink-muted mb-6">{intro.summary}</p>

      <p className="text-xs text-ink-faint mb-10">
        {ne ? "अन्तिम अद्यावधिक" : "Last updated"}{" "}
        <time dateTime={policy.updated}>
          {new Date(policy.updated).toLocaleDateString(ne ? "ne-NP" : "en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </time>
      </p>

      {policy.draft && (
        <p className="border-l-2 border-accent bg-paper-deep px-4 py-3 text-sm text-ink-muted mb-6">
          {ne
            ? "यो नीति मस्यौदा हो र कानुनी पुनरावलोकन बाँकी छ। कुनै प्रश्न भए सम्पर्क गर्नुहोस्।"
            : "This policy is a draft and has not yet been through legal review. Ask us if anything about it matters to a decision you are making."}
        </p>
      )}

      {englishBody && (
        <p
          lang="ne-NP"
          className="border-l-2 border-line bg-paper-deep px-4 py-3 text-sm text-ink-muted mb-10"
        >
          यी सर्तहरू अङ्ग्रेजीमा प्रकाशित छन्। नेपाली अनुवाद तयारी क्रममा छ;
          कुनै कुरा बुझ्न आवश्यक परेमा हामीलाई नेपालीमै सोध्न सक्नुहुन्छ।
        </p>
      )}

      <div className="space-y-10">
        {policy.sections.map((section) => {
          const heading = policyHeading(section, l);
          const body = policyBody(section, l);
          return (
            <section key={section.headingEn}>
              <h2 lang={heading.lang} className="text-2xl text-ink mb-3">
                {heading.text}
              </h2>
              <div className="space-y-4">
                {body.paragraphs.map((paragraph, i) => (
                  <p
                    key={i}
                    lang={body.lang}
                    className="text-ink-muted leading-relaxed"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <nav
        aria-label={ne ? "अन्य नीतिहरू" : "Other policies"}
        className="mt-16 border-t border-line pt-6"
      >
        <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-3">
          {ne ? "अन्य नीतिहरू" : "Other policies"}
        </h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {POLICIES.filter((p) => p.slug !== policy.slug).map((other) => (
            <li key={other.slug}>
              <Link
                href={{
                  pathname: "/policies/[slug]",
                  params: { slug: other.slug },
                }}
                className="text-sm text-ink-muted hover:text-ink transition-colors"
              >
                {policyIntro(other, l).title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
