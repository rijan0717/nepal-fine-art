import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { fontVariables } from "@/styles/fonts";
import { locales, localeTags, routing, type Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { localePath, SITE_URL } from "@/lib/seo/urls";
import "@/styles/globals.css";

/** Render both locales at build time rather than on first request. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: "site" });

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${t("name")} — ${t("tagline")}`,
      template: `%s | ${t("name")}`,
    },
    description: t("description"),
    alternates: {
      canonical: localePath(locale, "/"),
      languages: {
        // Reciprocal hreflang for each locale, plus x-default pointing at the
        // site root. The root redirects on the visitor's Accept-Language, so
        // it is the correct neutral entry point for unmatched locales
        // (proposal sections 4 and 8.1).
        ...Object.fromEntries(
          locales.map((l) => [localeTags[l], localePath(l, "/")]),
        ),
        "x-default": "/",
      },
    },
    openGraph: {
      type: "website",
      siteName: t("name"),
      locale: localeTags[locale as Locale].replace("-", "_"),
      url: localePath(locale, "/"),
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Required for static rendering — without it every page using translations
  // silently opts into dynamic rendering, which would cost us the SSG that
  // the SEO strategy depends on.
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "nav" });

  return (
    <html
      lang={localeTags[locale as Locale]}
      className={`${fontVariables} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink font-body">
        <NextIntlClientProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:text-paper focus:px-4 focus:py-2"
          >
            {t("skipToContent")}
          </a>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
