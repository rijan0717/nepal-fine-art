"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { addToCart, useCart } from "@/lib/cart/store";
import { announceCartAdd, CART_FLY_EVENT } from "@/lib/cart/fly";
import { CartDrawer } from "./cart-drawer";
import { FlyToCart } from "./fly-to-cart";
import { Tap } from "@/components/animations";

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
  const button = useRef<HTMLButtonElement>(null);

  const inCart = cart.lines.some((l) => l.artworkId === artworkId);

  function handleAdd() {
    /*
      A second press adds nothing, so it should not look as though it did.

      `addToCart` is already a no-op for a piece that is in the cart — an
      original is one of a kind — but the flight below was fired first and
      unconditionally, so a double click threw two thumbnails at the cart
      icon for one arrival. The store is the authority on whether this is
      a new line; this asks it before celebrating.
    */
    if (inCart) return;

    // Measured BEFORE the state change: adding swaps this button for the
    // "Added to your cart" panel, and a rect read afterwards would be
    // the rect of an element that no longer exists.
    announceCartAdd(button.current, imageUrl);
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
        <Tap hover={1} tap={0.97} className="block w-full">
          <Link
            href="/cart"
            className="block w-full rounded-lg bg-ink text-paper px-6 py-3.5 text-sm text-center hover:bg-deep transition-colors"
          >
            {locale === "ne" ? "कार्ट हेर्नुहोस्" : "View cart"}
          </Link>
        </Tap>
      </div>
    );
  }

  return (
    /* The press is what a touch device gets instead of the hover: without
       it, tapping the main call to action on a phone gives no feedback at
       all until the cart state changes. `hover={1}` leaves the lift off,
       because the colour change above already covers a mouse. */
    <Tap hover={1} tap={0.97} className="block w-full">
      <button
        ref={button}
        type="button"
        onClick={handleAdd}
        className="w-full rounded-lg bg-ink text-paper px-6 py-3.5 text-sm hover:bg-deep transition-colors"
      >
        {t("addToCart")}
      </button>
    </Tap>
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
export function CartIndicator({
  showFlyOverlay = true,
  variant = "desktop",
}: {
  showFlyOverlay?: boolean;
  variant?: "desktop" | "mobile";
} = {}) {
  const cart = useCart();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLAnchorElement>(null);

  const count = cart.lines.length;
  const label = locale === "ne" ? "कार्ट" : "Cart";

  // The badge takes the impact of the arriving piece. Timed to land as
  // the flight ends rather than when the count changes, which happens
  // the instant the button is pressed.
  const [landing, setLanding] = useState(false);
  useEffect(() => {
    // Held outside the handler so unmounting mid-flight cancels them.
    // A setState from a timer that outlived its component is the
    // classic way a drawer closing during an animation throws.
    const timers: ReturnType<typeof setTimeout>[] = [];

    function onFly() {
      timers.push(setTimeout(() => setLanding(true), 620));
      timers.push(setTimeout(() => setLanding(false), 1000));
    }

    window.addEventListener(CART_FLY_EVENT, onFly);
    return () => {
      window.removeEventListener(CART_FLY_EVENT, onFly);
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <Link
        ref={trigger}
        href="/cart"
        data-mobile-menu-cart={variant === "mobile" ? "true" : undefined}
        /* Found by the flying thumbnail, which is mounted by the header
           and so cannot be handed a ref to this. */
        data-cart-indicator={variant === "desktop" ? "true" : undefined}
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
            className={`absolute -right-2 -top-1.5 min-w-4 rounded-full bg-ink px-1 text-center text-[10px] leading-4 text-paper tabular-nums transition-transform duration-200 motion-reduce:transition-none ${
              landing ? "scale-150" : "scale-100"
            }`}
          >
            {count}
          </span>
        )}
      </Link>

      {/* Rendered here so it can measure the icon it is flying to. */}
      {showFlyOverlay && <FlyToCart target={trigger} />}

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
