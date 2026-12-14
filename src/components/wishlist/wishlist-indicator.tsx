"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  WISHLIST_FLY_EVENT,
  WISHLIST_OPEN_EVENT,
  useWishlist,
  type WishlistFlyDetail,
} from "@/lib/wishlist/store";
import { WishlistDrawer } from "./wishlist-drawer";
import { resolveFlightTarget } from "@/lib/cart/fly";

/**
 * Header wishlist heart icon with live saved count badge, flying-heart
 * arrival animation, and slide-over drawer matching `CartIndicator`.
 */
export function WishlistIndicator({
  showFlyOverlay = true,
  variant = "desktop",
}: {
  showFlyOverlay?: boolean;
  variant?: "desktop" | "mobile";
} = {}) {
  const wishlist = useWishlist();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLAnchorElement>(null);
  const [landing, setLanding] = useState(false);

  const count = wishlist.length;
  const label = locale === "ne" ? "इच्छासूची" : "Wishlist";

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    function onFly() {
      timers.push(setTimeout(() => setLanding(true), 620));
      timers.push(setTimeout(() => setLanding(false), 1000));
    }

    function onOpen() {
      setOpen(true);
    }

    window.addEventListener(WISHLIST_FLY_EVENT, onFly);
    window.addEventListener(WISHLIST_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener(WISHLIST_FLY_EVENT, onFly);
      window.removeEventListener(WISHLIST_OPEN_EVENT, onOpen);
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <Link
        ref={trigger}
        href="/wishlist"
        data-mobile-menu-wishlist={variant === "mobile" ? "true" : undefined}
        /* Found by the flying heart, which is mounted by the header and
           so cannot be handed a ref to this. */
        data-wishlist-indicator={variant === "desktop" ? "true" : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          event.preventDefault();
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={label}
        className="relative inline-flex items-center text-ink-muted hover:text-ink transition-colors"
      >
        <svg
          viewBox="0 0 24 24"
          className={`h-5 w-5 transition-transform duration-200 ${
            landing ? "scale-125 text-[#0a0a0a]" : "scale-100"
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 20.5s-7-4.5-9.2-8.4C1.2 9.2 2.4 5.5 6 4.7c2-.5 4 .3 5.2 1.8L12 7.5l.8-1C14 5 16 4.2 18 4.7c3.6.8 4.8 4.5 3.2 7.4C19 16 12 20.5 12 20.5Z" />
        </svg>
        <span className="sr-only">
          {label}
          {count > 0 ? `, ${count}` : ""}
        </span>

        {count > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -right-2 -top-1.5 min-w-4 rounded-full bg-[#0a0a0a] px-1 text-center text-[10px] leading-4 text-white tabular-nums transition-transform duration-200 motion-reduce:transition-none ${
              landing ? "scale-150" : "scale-100"
            }`}
          >
            {count}
          </span>
        )}
      </Link>

      {showFlyOverlay && <FlyToWishlist target={trigger} />}

      <WishlistDrawer
        open={open}
        onClose={() => setOpen(false)}
        returnFocusTo={trigger}
      />
    </>
  );
}

export function FlyToWishlist({
  target,
}: {
  /** Optional, and usually absent — see `FlyToCart`, which this mirrors. */
  target?: React.RefObject<Element | null>;
}) {
  const [flight, setFlight] = useState<WishlistFlyDetail | null>(null);
  const node = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onFly(event: Event) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setFlight((event as CustomEvent<WishlistFlyDetail>).detail);
    }

    window.addEventListener(WISHLIST_FLY_EVENT, onFly);
    return () => window.removeEventListener(WISHLIST_FLY_EVENT, onFly);
  }, []);

  useEffect(() => {
    if (!flight) return;

    const element = node.current;

    // Whichever of these is on screen at this width — see
    // `resolveFlightTarget`, which the cart's flight shares.
    const destination = resolveFlightTarget(target?.current, [
      "[data-wishlist-indicator]",
      "[data-mobile-menu-wishlist]",
      "[data-mobile-menu-toggle]",
    ]);
    if (!element || !destination) return;

    const dx = destination.left + destination.width / 2 - flight.from.x;
    const dy = destination.top + destination.height / 2 - flight.from.y;

    const animation = element.animate(
      [
        { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
        {
          transform: `translate3d(${dx * 0.55}px, ${dy * 0.35 - 50}px, 0) scale(0.85)`,
          opacity: 0.95,
          offset: 0.55,
        },
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.25)`,
          opacity: 0.2,
        },
      ],
      { duration: 680, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" },
    );

    animation.onfinish = () => setFlight(null);
    animation.oncancel = () => setFlight(null);

    return () => animation.cancel();
  }, [flight, target]);

  if (!flight || typeof document === "undefined") return null;

  const size = 40;

  // Into the body — see the note on the cart's flight, which this mirrors.
  return createPortal(
    <div
      ref={node}
      aria-hidden="true"
      className="pointer-events-none fixed z-[60] flex items-center justify-center rounded-full border border-stone-200 bg-white shadow-lg"
      style={{
        left: flight.from.x - size / 2,
        top: flight.from.y - size / 2,
        width: size,
        height: size,
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="#0a0a0a"
        stroke="#0a0a0a"
        strokeWidth="1.8"
      >
        <path d="M12 20.5s-7-4.5-9.2-8.4C1.2 9.2 2.4 5.5 6 4.7c2-.5 4 .3 5.2 1.8L12 7.5l.8-1C14 5 16 4.2 18 4.7c3.6.8 4.8 4.5 3.2 7.4C19 16 12 20.5 12 20.5Z" />
      </svg>
    </div>,
    document.body,
  );
}
