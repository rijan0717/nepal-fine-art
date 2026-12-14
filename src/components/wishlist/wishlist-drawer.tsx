"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  setWishlistItem,
  useWishlist,
  type WishlistItem,
} from "@/lib/wishlist/store";
import { addToCart, useCart } from "@/lib/cart/store";
import {
  validateCartAction,
  type CartLineState,
} from "@/lib/cart/actions";
import { Spinner } from "@/components/ui/skeleton";

/**
 * The wishlist, as a panel that slides in from the right — matching CartDrawer.
 *
 * `/wishlist` still exists as a full page and still works when opened in a
 * new tab or without JavaScript. Normal clicks on the header wishlist icon or
 * "View wishlist" open this drawer instead so browsing is never interrupted.
 */
export function WishlistDrawer({
  open,
  onClose,
  returnFocusTo,
}: {
  open: boolean;
  onClose: () => void;
  /** The control that opened it, so focus returns there on close. */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
  const localItems = useWishlist();
  const cart = useCart();
  const locale = useLocale();
  const ne = locale === "ne";
  const panel = useRef<HTMLDivElement>(null);

  const [serverItems, setServerItems] = useState<WishlistItem[]>([]);
  /** The piece whose availability is being checked, so its button can say so. */
  const [checking, setChecking] = useState<string | null>(null);
  /** Why a piece could not be added, kept against the row it belongs to. */
  const [blocked, setBlocked] = useState<Record<string, string>>({});
  const [signedIn, setSignedIn] = useState(false);

  const close = () => {
    onClose();
    returnFocusTo?.current?.focus();
  };

  // Sync any account-saved works when the drawer opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch(`/api/wishlist?include=items&locale=${encodeURIComponent(locale)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setSignedIn(Boolean(data.signedIn));
        if (Array.isArray(data.items)) {
          setServerItems(data.items as WishlistItem[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, locale]);

  // Escape, focus trap, and scroll lock — matching CartDrawer behaviour.
  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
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
    panel.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      if (!hasReturnTarget) previouslyFocused?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose, returnFocusTo]);

  if (!open || typeof document === "undefined") return null;

  // Merge account-saved items with browser-saved items without duplicates.
  const merged = [...serverItems];
  const seen = new Set(serverItems.map((i) => i.artworkId));
  for (const item of localItems) {
    if (!seen.has(item.artworkId)) {
      merged.push(item);
      seen.add(item.artworkId);
    }
  }

  const npr = (value: number) =>
    `NPR ${value.toLocaleString(ne ? "ne-NP" : "en-IN")}`;

  function handleRemove(item: WishlistItem) {
    setWishlistItem(item, false);
    setServerItems((prev) =>
      prev.filter((entry) => entry.artworkId !== item.artworkId),
    );
    fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artworkId: item.artworkId, wanted: false }),
    }).catch(() => {});
  }

  /**
   * ASKED BEFORE IT IS ADDED, not after.
   *
   * A wishlist is the one list on this site that is expected to be old:
   * people save a piece and come back to it months later, and what they
   * saved is a title, a price and a photograph copied into storage at the
   * moment they pressed the heart. Nothing in it knows the piece has since
   * sold. Adding it straight to the cart let a buyer carry something that
   * is gone all the way to checkout before anything said so — and the
   * price travelling with it could be a figure the gallery no longer
   * charges.
   *
   * `validateCartAction` is the same check the cart page runs on load, so
   * there is one definition of "available" rather than a second one here,
   * and the fresh price it returns is the one that goes into the cart.
   */
  async function handleAddToCart(item: WishlistItem) {
    // The button is disabled while this runs, but only from the next
    // render — and this is a round trip, so there is time for a second
    // click. Two checks for one piece is two queries and a race over
    // which answer lands last.
    if (checking) return;

    setChecking(item.artworkId);
    setBlocked((current) => {
      const next = { ...current };
      delete next[item.artworkId];
      return next;
    });

    try {
      const [state] = await validateCartAction([item.artworkId]);

      // No record at all means the piece has been withdrawn from the
      // catalogue entirely, which is as good a reason as any of the named
      // ones and must not fall through to "add it anyway".
      if (!state || !state.available) {
        setBlocked((current) => ({
          ...current,
          [item.artworkId]: reasonText(state?.reason),
        }));
        return;
      }

      addToCart({
        artworkId: item.artworkId,
        slug: item.slug,
        titleEn: item.titleEn,
        titleNe: item.titleNe,
        // The catalogue's figure, not the one saved with the heart.
        priceNpr: state.priceNpr ?? item.priceNpr,
        imageUrl: item.imageUrl,
      });
    } catch {
      setBlocked((current) => ({
        ...current,
        [item.artworkId]: ne
          ? "अहिले जाँच गर्न सकिएन। फेरि प्रयास गर्नुहोस्।"
          : "That could not be checked just now. Please try again.",
      }));
    } finally {
      setChecking(null);
    }
  }

  function reasonText(reason: CartLineState["reason"]): string {
    switch (reason) {
      case "SOLD":
        return ne ? "यो कलाकृति बिक्री भइसक्यो।" : "This piece has sold.";
      case "RESERVED":
        return ne
          ? "अर्को ग्राहकले राखेका छन्।"
          : "Another buyer is holding this piece.";
      case "ON_LOAN":
        return ne ? "प्रदर्शनीमा पठाइएको छ।" : "On loan to an exhibition.";
      case "PRICE_ON_REQUEST":
        return ne
          ? "मूल्यका लागि ग्यालरीमा सोध्नुहोस्।"
          : "Ask the gallery for a price on this piece.";
      default:
        return ne ? "अब उपलब्ध छैन।" : "No longer available.";
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label={ne ? "इच्छासूची बन्द गर्नुहोस्" : "Close the wishlist"}
        onClick={close}
        className="drawer-backdrop absolute inset-0 rounded-none bg-ink/40"
      />

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={ne ? "तपाईंको इच्छासूची" : "Your wishlist"}
        tabIndex={-1}
        className="drawer-panel absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper shadow-xl"
      >
        <header className="flex items-baseline justify-between gap-4 border-b border-line px-6 py-5">
          <h2 className="text-xl text-ink">
            {ne ? "तपाईंको इच्छासूची" : "Your wishlist"}
            {merged.length > 0 && (
              <span className="ml-2 text-sm text-ink-faint tabular-nums">
                {merged.length}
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

        {merged.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
            <p className="text-ink-muted">
              {ne
                ? "तपाईंको इच्छासूची खाली छ।"
                : "Your wishlist is empty."}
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
              {merged.map((item) => {
                const title =
                  ne && item.titleNe ? item.titleNe : item.titleEn;
                const inCart = cart.lines.some(
                  (line) => line.artworkId === item.artworkId,
                );
                return (
                  <li
                    key={item.artworkId}
                    className="flex gap-4 border-b border-line py-4 last:border-0"
                  >
                    <div className="relative h-20 w-20 shrink-0 bg-paper-deep">
                      {item.imageUrl && (
                        <Image
                          src={item.imageUrl}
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
                          params: { slug: item.slug },
                        }}
                        onClick={close}
                        className="text-ink hover:text-accent transition-colors"
                      >
                        {title}
                      </Link>
                      <p className="mt-1 text-sm text-ink-muted tabular-nums">
                        {item.priceNpr
                          ? npr(Number(item.priceNpr))
                          : ne
                            ? "मूल्य सोध्नुहोस्"
                            : "Price on request"}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-4">
                        {item.priceNpr && (
                          <button
                            type="button"
                            disabled={inCart || checking === item.artworkId}
                            onClick={() => handleAddToCart(item)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink underline underline-offset-4 hover:text-accent disabled:text-ink-faint disabled:no-underline transition-colors"
                          >
                            {/* The availability check is a round trip, so
                                it gets the same spinner as every other
                                wait in the shop. */}
                            {checking === item.artworkId && (
                              <Spinner className="h-3 w-3 border" />
                            )}
                            {checking === item.artworkId
                              ? ne
                                ? "जाँच हुँदै…"
                                : "Checking…"
                              : inCart
                                ? ne
                                  ? "कार्टमा छ"
                                  : "In cart"
                                : ne
                                  ? "कार्टमा थप्नुहोस्"
                                  : "Add to cart"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemove(item)}
                          className="text-xs text-ink-faint hover:text-danger transition-colors underline underline-offset-4"
                        >
                          {ne ? "हटाउनुहोस्" : "Remove"}
                        </button>
                      </div>

                      {/* Against the row, not in a toast: the answer is
                          about this piece and belongs beside it, where it
                          stays while the visitor decides what to do. */}
                      {blocked[item.artworkId] && (
                        <p
                          role="status"
                          className="mt-2 text-xs text-danger"
                        >
                          {blocked[item.artworkId]}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="border-t border-line px-6 py-5">
              {!signedIn && (
                <p className="mb-4 text-xs text-ink-faint">
                  {ne
                    ? "यी कलाकृतिहरू यही ब्राउजरमा सुरक्षित छन्। सबै डिभाइसमा राख्न साइन इन गर्नुहोस्।"
                    : "Saved in this browser. Sign in to sync across devices."}
                </p>
              )}

              <Link
                href="/wishlist"
                onClick={close}
                className="block rounded-lg bg-ink px-6 py-3.5 text-center text-sm text-paper hover:bg-deep transition-colors"
              >
                {ne ? "पूरा इच्छासूची हेर्नुहोस्" : "View full wishlist"}
              </Link>

              <Link
                href="/artworks"
                onClick={close}
                className="mt-3 block text-center text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
              >
                {ne ? "ग्यालरी हेर्नुहोस्" : "Browse the gallery"}
              </Link>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
