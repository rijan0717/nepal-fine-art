import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CartContents } from "@/components/cart/cart-contents";

export const metadata: Metadata = {
  title: "Cart",
  // A cart is per-visitor and has nothing to offer a search engine.
  robots: { index: false, follow: true },
};

export default async function CartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const nav = await getTranslations("nav");

  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-4xl text-ink mb-10">{nav("cart")}</h1>
      <CartContents />
    </div>
  );
}
