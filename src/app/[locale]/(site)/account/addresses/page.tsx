import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { requireAccount } from "@/lib/auth/guards";
import { listAddresses } from "@/lib/account/queries";
import { AddressBook } from "@/components/account/address-book";

export const metadata = { title: "Your addresses" };

export default async function AccountAddressesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const session = await requireAccount("addresses");
  const addresses = await listAddresses(session.id);
  const t = await getTranslations("account");

  return (
    <>
      <h2 className="text-3xl text-ink mb-2">{t("addressesTitle")}</h2>
      <p className="text-sm text-ink-muted mb-8">{t("addressesLead")}</p>

      <AddressBook addresses={addresses} />
    </>
  );
}

export const instant = false;
