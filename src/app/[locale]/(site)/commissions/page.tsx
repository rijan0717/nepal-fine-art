import { Reveal, Stagger, StaggerItem } from "@/components/animations";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/urls";
import { listCommissionWorks } from "@/lib/commissions/queries";
import { localise, slugFor, formatDimensions } from "@/lib/content/localise";
import { ProtectedImage } from "@/components/gallery/protected-image";
import { ContactForm } from "@/components/forms/contact-form";
import { ContactChannels } from "@/components/commissions/contact-channels";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const l = locale as Locale;
  const t = await getTranslations({ locale, namespace: "commissions" });

  return {
    title: t("title"),
    description: t("lead"),
    alternates: {
      canonical: localePath(l, "/commissions"),
      languages: {
        en: localePath("en", "/commissions"),
        "ne-NP": localePath("ne", "/commissions"),
        "x-default": "/",
      },
    },
  };
}

/**
 * Custom work: what the artist has made to order, and how to ask for one.
 *
 * The portfolio comes BEFORE the form. A commission is an expensive,
 * uncertain thing to ask a stranger for, and the question behind every
 * enquiry is "have you done this before, and what did it look like?" — so
 * the page answers that first and asks for the brief second.
 *
 * Three ways to start, in order of how much they give the gallery to work
 * with: the brief form, WhatsApp, a phone call.
 */
export default async function CommissionsPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const t = await getTranslations("commissions");
  const works = await listCommissionWorks(12);

  return (
    <div className="container-page py-20">
      <div className="container-reading px-0">
        <h1 className="text-4xl text-ink mb-4">{t("title")}</h1>
        <p className="text-lg text-ink-muted mb-16 leading-relaxed">
          {t("lead")}
        </p>
      </div>

      {/* The portfolio. */}
      <Reveal direction="up" as="section" className="mb-20">
        <h2 className="text-2xl text-ink mb-2">{t("portfolioTitle")}</h2>
        <p className="text-ink-muted mb-10 max-w-2xl">{t("portfolioLead")}</p>

        {works.length === 0 ? (
          <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
            {t("portfolioEmpty")}
          </p>
        ) : (
          <Stagger as="ul" className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {works.map((work) => {
              const title = localise(work, "title", l);
              const summary = localise(work, "summary", l);
              const credit = localise(work, "clientCredit", l);
              const image = work.images[0];
              const dimensions = formatDimensions(work.widthCm, work.heightCm);

              return (
                <StaggerItem key={work.id} as="li" direction="up">
                  <Link
                    href={{
                      pathname: "/commissions/[slug]",
                      params: { slug: slugFor(work, l) },
                    }}
                    className="group block"
                  >
                    <div className="aspect-[4/5] bg-paper-sunk overflow-hidden">
                      {image && (
                        <ProtectedImage
                          src={image.url}
                          alt={
                            (l === "ne" ? image.altNe : image.altEn) ??
                            title.value
                          }
                          width={image.width ?? 800}
                          height={image.height ?? 1000}
                          blurDataURL={image.blurDataUrl ?? undefined}
                          focalX={image.focalX}
                          focalY={image.focalY}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <h3
                      lang={title.lang}
                      className="mt-3 text-xl text-ink group-hover:text-accent transition-colors"
                    >
                      {title.value}
                    </h3>

                    <p className="text-xs text-ink-faint">
                      {[
                        credit.value || null,
                        dimensions,
                        work.year?.toString(),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>

                    {summary.value && (
                      <p
                        lang={summary.lang}
                        className="mt-1.5 text-sm text-ink-muted"
                      >
                        {summary.value}
                      </p>
                    )}
                  </Link>
                </StaggerItem>
              );
            })}
          </Stagger>
        )}
      </Reveal>

      {/* The ask. */}
      <Reveal direction="up" as="section" className="container-reading px-0 border-t border-line pt-16">
        <h2 className="text-2xl text-ink mb-6">{t("send")}</h2>
        <ContactForm variant="COMMISSION" />

        <div className="mt-12 border-t border-line pt-8">
          <h3 className="text-lg text-ink mb-1">{t("orTalk")}</h3>
          <p className="text-sm text-ink-muted mb-5">{t("orTalkLead")}</p>
          <ContactChannels
            locale={l}
            message={
              l === "ne"
                ? "नमस्ते! म अर्डरमा चित्र बनाउने बारेमा सोध्न चाहन्छु।"
                : "Hello! I would like to ask about commissioning a painting."
            }
          />
        </div>
      </Reveal>
    </div>
  );
}
