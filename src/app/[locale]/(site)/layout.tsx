import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CartAccountSync } from "@/components/cart/cart-account-sync";
import { RouteProgress } from "@/components/ui/route-progress";

/**
 * Everything a visitor sees: the header, the footer and the skip link.
 *
 * A route group, so none of this appears in a URL. The admin lives
 * outside it and is framed by its own chrome instead.
 */
export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "nav" });

  return (
    <div data-site-ui className="flex min-h-full flex-1 flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:text-paper focus:px-4 focus:py-2"
      >
        {t("skipToContent")}
      </a>
      {/* Renders nothing. Mounted here so the guest cart and the account
          cart are reconciled once per session, rather than each button
          that touches the cart having to remember to do it. */}
      <CartAccountSync />
      {/* Answers a click on the storefront's prerendered routes, which
          have no loading.tsx of their own and so would otherwise sit
          still between the click and the page. Admin and account screens
          have their skeletons and do not need it. */}
      <RouteProgress />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
