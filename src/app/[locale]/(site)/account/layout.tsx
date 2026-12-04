import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { requireAccount } from "@/lib/auth/guards";
import { AccountNav } from "@/components/account/account-nav";

/**
 * The account area.
 *
 * Guarded here AND in every action beneath it, for the reason the admin is:
 * a server action is reachable directly over HTTP and never passes through
 * this component, so a layout check protects the view and not the operation.
 *
 * Unlike the admin, an unauthenticated visitor is sent to the sign-in page
 * rather than shown a 404 — this area is linked from the header of every
 * page, so its existence is not a secret, and a 404 would read as "your
 * account is gone" to someone whose session simply lapsed.
 */
export default async function AccountLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  await requireAccount();

  const t = await getTranslations({ locale, namespace: "account" });

  return (
    <div className="container-page py-16">
      <h1 className="text-4xl text-ink mb-8">{t("title")}</h1>

      <AccountNav
        items={[
          { href: "/account", label: t("navProfile") },
          { href: "/account/orders", label: t("navOrders") },
          { href: "/account/addresses", label: t("navAddresses") },
          { href: "/account/wishlist", label: t("navWishlist") },
        ]}
      />

      {children}
    </div>
  );
}
