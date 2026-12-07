"use client";

import { useEffect, useRef, useState } from "react";
import { CART_FLY_EVENT, type CartFlyDetail } from "@/lib/cart/fly";

/**
 * The thumbnail that flies from the button into the cart icon.
 *
 * WHY IT EXISTS. A guest cart lives in localStorage and the header badge
 * is small: press "Add to cart" at the bottom of a long page and the
 * only evidence anything happened is a number changing in a corner
 * nobody is looking at. The flight draws the eye to where the piece
 * went, which is the whole job — people ask "did that work?" far more
 * often than they misread a badge.
 *
 * IT IS DECORATION. `aria-hidden`, pointer-events off, and the add is
 * already announced in the page by the button itself. Nothing here is
 * the only way to learn anything.
 *
 * Web Animations rather than CSS keyframes: the path depends on two
 * rectangles that are only known at click time, and expressing that in
 * CSS means writing custom properties into a style attribute and hoping
 * the transition starts on the right frame.
 */
export function FlyToCart({ target }: { target: React.RefObject<Element | null> }) {
  const [flight, setFlight] = useState<CartFlyDetail | null>(null);
  const node = useRef<HTMLDivElement>(null);

  // Listen for the announcement. The button that fired it may be far
  // down the page or inside a drawer; all this needs is the rectangle.
  // The reasons NOT to fly are settled here, in the handler, rather than
  // in the effect below: nothing is put into state that would only have
  // to be taken straight back out, which is a cascading render and what
  // the lint rule about setState in an effect is for.
  useEffect(() => {
    function onFly(event: Event) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setFlight((event as CustomEvent<CartFlyDetail>).detail);
    }
    window.addEventListener(CART_FLY_EVENT, onFly);
    return () => window.removeEventListener(CART_FLY_EVENT, onFly);
  }, []);

  useEffect(() => {
    if (!flight) return;

    const element = node.current;
    const directRect = target.current?.getBoundingClientRect();
    const mobileCartRect = document
      .querySelector("[data-mobile-menu-cart]")
      ?.getBoundingClientRect();
    const mobileMenuRect = document
      .querySelector("[data-mobile-menu-toggle]")
      ?.getBoundingClientRect();

    const destination =
      directRect && directRect.width > 0 && directRect.height > 0
        ? directRect
        : mobileCartRect && mobileCartRect.width > 0 && mobileCartRect.height > 0
          ? mobileCartRect
          : mobileMenuRect && mobileMenuRect.width > 0 && mobileMenuRect.height > 0
            ? mobileMenuRect
            : null;
    if (!element || !destination) return;

    const dx = destination.left + destination.width / 2 - flight.from.x;
    const dy = destination.top + destination.height / 2 - flight.from.y;

    const animation = element.animate(
      [
        { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
        {
          // Up and over before dropping in: a straight line between two
          // points on a page reads as a glitch, an arc reads as a throw.
          transform: `translate3d(${dx * 0.55}px, ${dy * 0.35 - 60}px, 0) scale(0.6)`,
          opacity: 0.95,
          offset: 0.55,
        },
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.1)`,
          opacity: 0.2,
        },
      ],
      { duration: 700, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" },
    );

    animation.onfinish = () => setFlight(null);
    animation.oncancel = () => setFlight(null);

    return () => animation.cancel();
  }, [flight, target]);

  if (!flight) return null;

  // Capped: the origin may be a full-width button, and a 600px square
  // crossing the page is a wipe, not a flourish.
  const size = Math.min(flight.from.width, flight.from.height, 72) || 48;

  return (
    <div
      ref={node}
      aria-hidden="true"
      className="pointer-events-none fixed z-[60] overflow-hidden rounded-sm border border-line bg-paper-deep shadow-lg"
      style={{
        left: flight.from.x - size / 2,
        top: flight.from.y - size / 2,
        width: size,
        height: size,
      }}
    >
      {flight.imageUrl && (
        // A plain <img>: this is a 48px decoration that lives for 700ms,
        // and routing it through next/image would cost a new optimised
        // variant of a file the page has already loaded.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={flight.imageUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}
