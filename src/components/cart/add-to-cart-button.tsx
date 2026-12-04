"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { addToCart, useCart } from "@/lib/cart/store";
import { CartDrawer } from "./cart-drawer";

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

/**
 * The cart in the site header.
 *
 * An icon rather than the word "Cart": the header had five words and a
 * button competing in one corner, and this is the one control whose
 * meaning a picture carries perfectly well. The word is still there for
 * anything that reads the page aloud.
 *
 * It stays a real link to /cart and only intercepts the click when
 * JavaScript is running, so the cart is never unreachable because a
 * script failed. A modified click — new tab, new window — is left alone,
 * because somebody asking for a new tab wants the page, not a panel.
 */
export function CartIndicator() {
  const cart = useCart();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLAnchorElement>(null);

  const count = cart.lines.length;
  const label = locale === "ne" ? "कार्ट" : "Cart";

  return (
    <>
      <Link
        ref={trigger}
        href="/cart"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          event.preventDefault();
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex items-center text-ink-muted hover:text-ink transition-colors"
      >
        <CartIcon />
        <span className="sr-only">
          {label}
          {count > 0 ? `, ${count}` : ""}
        </span>

        {count > 0 && (
          // Aria-hidden: the count is already in the link's own label
          // above, and a screen reader should not hear the number twice.
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-ink px-1 text-center text-[10px] leading-4 text-paper tabular-nums"
          >
            {count}
          </span>
        )}
      </Link>

      <CartDrawer
        open={open}
        onClose={() => setOpen(false)}
        returnFocusTo={trigger}
      />
    </>
  );
}

/** Inline, because one icon does not justify a dependency. */
function CartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 5h2l1.5 10.5A2 2 0 0 0 9.5 17h7.2a2 2 0 0 0 2-1.6L20 8H6.2" />
      <circle cx="10" cy="20" r="1" />
      <circle cx="17" cy="20" r="1" />
    </svg>
  );
}
