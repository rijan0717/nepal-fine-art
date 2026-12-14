"use client";

/**
 * "That went into the cart" — the animation, not the state.
 *
 * WHY AN EVENT AND NOT THE STORE. The cart store holds what is in the
 * cart; this is about one moment in time, and putting a transient
 * "animate now" flag in persisted state means a refresh replays the
 * animation. A DOM event is the right shape: the button announces that
 * something was added and from where, the header indicator animates if
 * it is listening, and nothing is left behind when it is over.
 *
 * The header may not be mounted — the cart page has no indicator, and
 * the mobile header hides it — in which case nobody listens and the
 * event is simply dropped. Firing into the void is the correct
 * behaviour, not a failure to handle.
 */

export const CART_FLY_EVENT = "nfa:cart-fly";

export type CartFlyDetail = {
  /** Where the piece started, in viewport coordinates. */
  from: { x: number; y: number; width: number; height: number };
  /** Thumbnail to fly, when the caller has one. */
  imageUrl: string | null;
};

/**
 * Announce an add, measured from the element that was clicked.
 *
 * Measured here rather than in the listener because only the caller
 * knows which element it was, and a rect taken a frame later has already
 * moved if the click caused a layout change.
 */
export function announceCartAdd(
  origin: Element | null,
  imageUrl: string | null,
): void {
  if (typeof window === "undefined" || !origin) return;

  const rect = origin.getBoundingClientRect();
  const detail: CartFlyDetail = {
    from: {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
    },
    imageUrl,
  };

  window.dispatchEvent(new CustomEvent<CartFlyDetail>(CART_FLY_EVENT, { detail }));
}

/**
 * Where a flight should land, given the places it might.
 *
 * WHY THIS IS A SEARCH AND NOT A REF. The destination depends on the
 * width of the screen: on a desktop it is the cart icon in the header,
 * on a phone that icon lives inside a menu that is usually shut, and the
 * only thing on screen is the hamburger that opens it. A ref can only
 * point at one of them, and the one it points at is the one that is
 * hidden half the time.
 *
 * `getBoundingClientRect` on a `display: none` element is all zeroes, so
 * "the first candidate with a real size" IS the test for "the one the
 * visitor can actually see" — no media query to keep in step with the
 * breakpoints in the markup.
 */
export function resolveFlightTarget(
  direct: Element | null | undefined,
  selectors: string[],
): DOMRect | null {
  if (typeof document === "undefined") return null;

  const candidates: (Element | null | undefined)[] = [
    direct,
    ...selectors.map((selector) => document.querySelector(selector)),
  ];

  for (const candidate of candidates) {
    const rect = candidate?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) return rect;
  }

  return null;
}
