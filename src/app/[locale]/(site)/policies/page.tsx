import { Stagger, StaggerItem } from "@/components/animations";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";
import { POLICIES, policyIntro } from "@/lib/legal/policies";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const l = locale as Locale;

  return {
    title: l === "ne" ? "नीति तथा सर्तहरू" : "Policies",
    description:
      l === "ne"
        ? "बिक्री, गोपनीयता, डेलिभरी, फिर्ता, कुकिज र प्रतिलिपि अधिकारसम्बन्धी नीतिहरू।"
        : "Terms of sale, privacy, delivery, returns, cookies and copyright.",
    alternates: {
      canonical: localePath(l, "/policies"),
      languages: {
        en: localePath("en", "/policies"),
        "ne-NP": localePath("ne", "/policies"),
        "x-default": "/",
      },
    },
  };
}

/**
 * The policy index.
 *
 * Listed with each policy's summary rather than as bare links. Someone
 * arriving here is usually looking for one specific answer — can I send it
 * back, what do you do with my address — and a list of six titles makes them
 * open pages until they find it.
 */
export default async function PoliciesPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const ne = l === "ne";

  return (
    <div className="container-reading py-20">
      <h1 className="text-4xl text-ink mb-3">
        {ne ? "नीति तथा सर्तहरू" : "Policies"}
      </h1>
      <p className="text-ink-muted mb-12 max-w-2xl">
        {ne
          ? "किनमेल, गोपनीयता र कलाकृतिसम्बन्धी हाम्रा सर्तहरू। कुनै कुरा स्पष्ट नभएमा सम्पर्क गर्नुहोस्।"
          : "The gallery's terms for buying, for your information, and for the work itself. If anything here is unclear, ask us."}
      </p>

      <Stagger as="ul" className="border-t border-line">
        {POLICIES.map((policy) => {
          const intro = policyIntro(policy, l);
          return (
            <StaggerItem
              key={policy.slug}
              as="li"
              direction="up"
              className="border-b border-line"
            >
              <Link
                href={{
                  pathname: "/policies/[slug]",
                  params: { slug: policy.slug },
                }}
                className="group block py-6"
              >
                <h2 className="text-2xl text-ink group-hover:text-accent transition-colors">
                  {intro.title}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">{intro.summary}</p>
              </Link>
            </StaggerItem>
          );
        })}
      </Stagger>

      <p className="mt-10 text-xs text-ink-faint">
        {ne
          ? "यी नीतिहरू हालै तयार पारिएका हुन् र कानुनी पुनरावलोकन बाँकी छ।"
          : "These policies were drafted for this site and are awaiting legal review."}
      </p>
    </div>
  );
}
