"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { addToCart, useCart } from "@/lib/cart/store";

export function AddToCartButton({
  artworkId,
  slug,
  titleEn,
  titleNe,
  priceNpr,
  imageUrl,
}: {
  artworkId: string;
  slug: string;
  titleEn: string;
  titleNe: string | null;
  priceNpr: string | null;
  imageUrl: string | null;
}) {
  const t = useTranslations("artwork");
  const locale = useLocale();
  const cart = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const inCart = cart.lines.some((l) => l.artworkId === artworkId);

  function handleAdd() {
    addToCart({ artworkId, slug, titleEn, titleNe, priceNpr, imageUrl });
    setJustAdded(true);
  }

  if (inCart) {
    return (
      <div className="space-y-2">
        <p
          role={justAdded ? "status" : undefined}
          className="border-l-2 border-available bg-paper px-4 py-3 text-sm text-ink"
        >
          {locale === "ne" ? "कार्टमा थपियो।" : "Added to your cart."}
        </p>
        <Link
          href="/cart"
          className="block w-full bg-ink text-paper px-6 py-3.5 text-sm text-center hover:bg-deep transition-colors"
        >
          {locale === "ne" ? "कार्ट हेर्नुहोस्" : "View cart"}
        </Link>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleAdd}
      className="w-full bg-ink text-paper px-6 py-3.5 text-sm hover:bg-deep transition-colors"
    >
      {t("addToCart")}
    </button>
  );
}

/** Cart count for the site header. */
export function CartIndicator() {
  const cart = useCart();
  const locale = useLocale();
  const count = cart.lines.length;

  return (
    <Link
      href="/cart"
      className="text-sm text-ink-muted hover:text-ink transition-colors"
    >
      {locale === "ne" ? "कार्ट" : "Cart"}
      {count > 0 && (
        <span className="ml-1.5 inline-block bg-ink text-paper text-xs px-1.5 py-0.5 tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
