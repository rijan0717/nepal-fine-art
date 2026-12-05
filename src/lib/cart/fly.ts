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
