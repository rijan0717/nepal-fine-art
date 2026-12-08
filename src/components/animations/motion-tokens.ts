/**
 * The vocabulary every animation on the storefront is built from.
 *
 * One file so that "how far things move" and "how fast" are decisions made
 * once rather than re-typed at each call site. Change a number here and the
 * whole site changes with it; pass a prop at a call site to override it in
 * one place only.
 *
 * EVERYTHING ANIMATES TRANSFORM AND OPACITY, AND NOTHING ELSE. Those two
 * are the only properties a browser can animate on the compositor without
 * laying the page out again, which is what keeps a gallery of large
 * photographs at sixty frames a second on a mid-range phone. The one
 * deliberate exception is `Collapse`, which has to animate height because
 * an accordion that does not change height does not open; it is commented
 * where it happens.
 */

/** How far a revealed element travels, in pixels. */
export const DISTANCE = 24;

/** How long a reveal takes, in seconds. */
export const DURATION = 0.55;

/** The gap between one item in a list and the next, in seconds. */
export const STAGGER = 0.1;

/**
 * The house easing curve, shared with the CSS animations in globals.css so
 * that motion-driven and CSS-driven movement feel like the same hand.
 * Starts fast and settles gently, which reads as arrival rather than as a
 * slide.
 */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Press and hover physics.
 *
 * A spring rather than a duration: a press should feel like it has weight,
 * and the finger may leave the button at any point, which a fixed-length
 * tween cannot answer gracefully.
 */
export const SPRING = { type: "spring", stiffness: 400, damping: 28 } as const;

/** How much of an element must be on screen before it reveals. */
export const VIEWPORT_AMOUNT = 0.2;

export type Direction = "up" | "down" | "left" | "right";

/**
 * Where an element starts, given the direction it should arrive from.
 *
 * Named for the direction of TRAVEL, not for the side it starts on: "up"
 * rises from below, "left" comes in from the left edge. That is how the
 * direction reads at a call site — `<Reveal direction="left">` next to an
 * image means the image slides in from the left.
 */
export function offsetFor(
  direction: Direction,
  distance: number = DISTANCE,
): { x?: number; y?: number } {
  switch (direction) {
    case "up":
      return { y: distance };
    case "down":
      return { y: -distance };
    case "left":
      return { x: -distance };
    case "right":
      return { x: distance };
  }
}
