import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { fontVariables } from "@/styles/fonts";
import { MotionProvider } from "@/components/animations/motion-provider";
import { locales, localeTags, routing, type Locale } from "@/i18n/routing";
import { localePath, SITE_URL } from "@/lib/seo/urls";
import "@/styles/globals.css";

/**
 * The document shell, and nothing else.
 *
 * Deliberately free of the site header and footer. Everything a visitor
 * sees lives under the `(site)` route group, which adds that chrome; the
 * admin sits outside it and brings its own. Before this split the admin
 * was framed by the storefront navigation — a gallery administrator
 * looking at the order book does not need a "Create account" button, and
 * the two sets of navigation competing for the same corner of the screen
 * made the tool feel like a page of the shop.
 *
 * A route group is the right instrument because it changes the layout
 * tree without touching a single URL, and costs nothing at runtime — the
 * alternative, reading the path in this layout to decide what to render,
 * would make every page dynamic and lose the prerendering the SEO
 * strategy depends on.
 */

/** Render both locales at build time rather than on first request. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * The colour the browser paints its own chrome with — Android's status
 * bar, Safari's toolbar on iOS. Taken from the mark's navy, so the frame
 * around the page matches the roundel rather than defaulting to white.
 */
export const viewport: Viewport = {
  themeColor: "#1E2557",
};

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

  return (
    <html
      lang={localeTags[locale as Locale]}
      className={`${fontVariables} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink font-body">
        {/*
          Scroll reveals start at opacity 0 and are brought in by script.
          With no script there is nothing to bring them in, so this marks
          the document and the `.no-js` rule in globals.css hands every
          revealed section back. It renders only when scripts are off, so
          it costs a browser nothing and cannot disagree with hydration.
        */}
        <noscript>
          <style
            dangerouslySetInnerHTML={{
              __html:
                "[data-reveal]{opacity:1!important;transform:none!important}",
            }}
          />
        </noscript>
        <NextIntlClientProvider>
          <MotionProvider>{children}</MotionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
