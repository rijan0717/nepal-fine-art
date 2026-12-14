import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { readSessionUser } from "@/lib/auth/session";
import { listAddresses } from "@/lib/account/queries";

/** Localised, so the browser tab reads the visitor's language rather than
 *  English on a Nepali page. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("title"),
    // Nothing here is the same twice and none of it is for a crawler.
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("checkout");

  /*
    What the gallery already knows about whoever is signed in.

    `readSessionUser` rather than `getCurrentUser`: the latter rotates the
    refresh cookie, and a cookie write inside a Server Component throws.

    The account carries a name and an email, which is what registration
    asked for. It never asked for a phone number, so that comes from a
    saved address where there is one — the default, or the only one — and
    is simply absent otherwise. A guest gets three empty fields, which is
    the form as it was.
  */
  const session = await readSessionUser();
  const addresses = session ? await listAddresses(session.id) : [];
  const saved = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

  return (
    <div className="container-page py-16">
      <h1 className="text-4xl text-ink mb-2">{t("title")}</h1>
      <p className="text-sm text-ink-muted mb-10">{t("lead")}</p>
      <CheckoutForm
        defaults={{
          fullName: session?.name ?? "",
          email: session?.email ?? "",
          phone: saved?.phone ?? "",
        }}
      />
    </div>
  );
}
