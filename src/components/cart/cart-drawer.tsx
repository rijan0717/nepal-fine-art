"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cartTotal, priceOf, removeFromCart, useCart } from "@/lib/cart/store";

/**
 * The cart, as a panel that slides in from the right.
 *
 * WHY A PANEL AND NOT A PAGE. Adding to a cart is a step on the way to
 * something else — usually looking at another painting. Navigating to a
 * full page for it throws away the gallery the visitor was browsing and
 * makes them find their way back.
 *
 * `/cart` still exists and still works. The header's cart is a real link
 * to it; this only intercepts the click when JavaScript is running. That
 * is deliberate — the one thing a shop must never do is lose the cart
 * because a script failed.
 *
 * WHAT A DIALOG HAS TO DO, and what is easy to leave out:
 *
 *   - `role="dialog"` with `aria-modal`, so a screen reader treats the
 *     rest of the page as inert while it is open;
 *   - focus moves into the panel when it opens and returns to the button
 *     that opened it when it closes — otherwise a keyboard user is
 *     dropped at the top of the document;
 *   - focus is trapped inside while open, or Tab walks out of the panel
 *     into a page the visitor cannot see;
 *   - Escape closes it, and so does the backdrop;
 *   - the page behind does not scroll, which is what makes a drawer feel
 *     like a layer rather than a second scrollbar.
 *
 * The slide is a CSS animation on mount, not a class toggled from an
 * effect: the element arrives already animating, so there is no first
 * frame to wait for and no extra render to schedule. Both the transform
 * and the backdrop's opacity run on the compositor, and under
 * `prefers-reduced-motion` neither animates at all.
 *
 * RENDERED THROUGH A PORTAL, and that is not a stylistic choice. This
 * component is mounted inside the site header, which is sticky — and a
 * sticky or transformed ancestor becomes the containing block for
 * `position: fixed`, so the panel was sized against the header instead of
 * the viewport and stopped two thirds of the way down the page. The
 * portal moves it to `document.body`, where `fixed` means what it says.
 */
export function CartDrawer({
  open,
  onClose,
  returnFocusTo,
}: {
  open: boolean;
  onClose: () => void;
  /** The control that opened it, so focus can go back where it was. */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
  const cart = useCart();
  const locale = useLocale();
  const ne = locale === "ne";
  const panel = useRef<HTMLDivElement>(null);
  // A plain function, not `useCallback`: React's compiler memoizes this
  // itself, and a manual memo it cannot verify is one it refuses to
  // compile around.
  const close = () => {
    onClose();
    returnFocusTo?.current?.focus();
  };

  // Escape, the focus trap, and the scroll lock — all only while open.
  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    // Copied now: by the time the cleanup runs the ref may point
    // somewhere else, or nowhere.
    const hasReturnTarget = Boolean(returnFocusTo?.current);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== "Tab" || !panel.current) return;

      const focusable = panel.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    // Into the panel, not onto the close button: a screen reader should
    // hear the heading and the contents before the way out.
    panel.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      if (!hasReturnTarget) previouslyFocused?.focus();
    };
    // `close` is deliberately absent: it is re-created every render, and
    // depending on it would tear down and rebuild the key handler, the
    // scroll lock and the focus trap on each one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose, returnFocusTo]);

  // Not during the server render, and not before hydration: there is no
  // `document` to portal into, and rendering the panel inline for one
  // frame would put it back inside the header's containing block.
  if (!open || typeof document === "undefined") return null;

  const total = cartTotal(cart.lines);
  const npr = (value: number) =>
    `NPR ${value.toLocaleString(ne ? "ne-NP" : "en-IN")}`;

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* The backdrop. A button rather than a div with a click handler,
          so it is a real control and not a trap for anybody navigating
          by keyboard. */}
      <button
        type="button"
        aria-label={ne ? "बन्द गर्नुहोस्" : "Close the cart"}
        onClick={close}
        className="drawer-backdrop absolute inset-0 rounded-none bg-ink/40"
      />

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={ne ? "तपाईंको कार्ट" : "Your cart"}
        tabIndex={-1}
        className="drawer-panel absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper shadow-xl"
      >
        <header className="flex items-baseline justify-between gap-4 border-b border-line px-6 py-5">
          <h2 className="text-xl text-ink">
            {ne ? "तपाईंको कार्ट" : "Your cart"}
            {cart.lines.length > 0 && (
              <span className="ml-2 text-sm text-ink-faint tabular-nums">
                {cart.lines.length}
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={close}
            className="text-sm text-ink-muted hover:text-ink transition-colors"
          >
            {ne ? "बन्द" : "Close"}
          </button>
        </header>

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
            <p className="text-ink-muted">
              {ne ? "कार्ट खाली छ।" : "Your cart is empty."}
            </p>
            <Link
              href="/artworks"
              onClick={close}
              className="rounded-lg bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
            >
              {ne ? "कलाकृति हेर्नुहोस्" : "Browse the gallery"}
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-6 py-4">
              {cart.lines.map((line) => {
                const title =
                  ne && line.titleNe ? line.titleNe : line.titleEn;
                return (
                  <li
                    key={line.artworkId}
                    className="flex gap-4 border-b border-line py-4 last:border-0"
                  >
                    <div className="relative h-20 w-20 shrink-0 bg-paper-deep">
                      {line.imageUrl && (
                        <Image
                          src={line.imageUrl}
                          alt=""
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <Link
                        href={{
                          pathname: "/artworks/[slug]",
                          params: { slug: line.slug },
                        }}
                        onClick={close}
                        className="text-ink hover:text-accent transition-colors"
                      >
                        {title}
                      </Link>
                      <p className="mt-1 text-sm text-ink-muted tabular-nums">
                        {line.priceNpr
                          ? npr(priceOf(line))
                          : ne
                            ? "मूल्य सोध्नुहोस्"
                            : "Price on request"}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(line.artworkId)}
                        className="mt-1 text-xs text-ink-faint hover:text-danger transition-colors underline underline-offset-4"
                      >
                        {ne ? "हटाउनुहोस्" : "Remove"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="border-t border-line px-6 py-5">
              <div className="mb-4 flex items-baseline justify-between">
                <span className="text-sm text-ink-muted">
                  {ne ? "जम्मा" : "Subtotal"}
                </span>
                <span className="text-lg text-ink tabular-nums">
                  {npr(total)}
                </span>
              </div>

              <p className="mb-4 text-xs text-ink-faint">
                {ne
                  ? "ढुवानी शुल्क भुक्तानी पृष्ठमा गणना गरिन्छ।"
                  : "Delivery is calculated at checkout."}
              </p>

              <Link
                href="/checkout"
                onClick={close}
                className="block rounded-lg bg-ink px-6 py-3.5 text-center text-sm text-paper hover:bg-deep transition-colors"
              >
                {ne ? "भुक्तानीमा जानुहोस्" : "Go to checkout"}
              </Link>

              <Link
                href="/cart"
                onClick={close}
                className="mt-3 block text-center text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
              >
                {ne ? "पूरा कार्ट हेर्नुहोस्" : "View the full cart"}
              </Link>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
