"use client";

import { type Variants } from "motion/react";
import type { ReactNode } from "react";
import { TAGS, type TagName } from "./motion-tags";
import {
  DISTANCE,
  DURATION,
  EASE,
  VIEWPORT_AMOUNT,
  offsetFor,
  type Direction,
} from "./motion-tokens";

/**
 * Fade a block in as it arrives on screen.
 *
 * `direction` is the direction of travel: "up" rises from below the fold,
 * "left" enters from the left edge, "right" from the right, "down" drops
 * from above.
 *
 * By default it animates once — content that re-animates every time it
 * passes the fold turns a long page into a fairground, and a visitor
 * scrolling back up to re-read something does not want it to flicker.
 *
 * `trigger="load"` swaps `whileInView` for `animate`, for the handful of
 * places that must animate on first paint rather than on scroll: the hero
 * and the header are above the fold on every device, so waiting for an
 * intersection there would mean waiting for a scroll that never comes.
 *
 * REDUCED MOTION removes the travel and keeps the fade. The preference is
 * about vestibular discomfort, which movement across the screen causes and
 * a change in opacity does not — so the page still reads as composed
 * rather than snapping into place, without making anybody ill. That is
 * handled once, for the whole site, by `MotionProvider`: nothing here may
 * branch on the preference while rendering, because the server cannot read
 * it and the resulting markup would not survive hydration.
 */
export function Reveal({
  children,
  direction = "up",
  delay = 0,
  duration = DURATION,
  distance = DISTANCE,
  once = true,
  amount = VIEWPORT_AMOUNT,
  trigger = "inView",
  as = "div",
  className,
}: {
  children: ReactNode;
  /** The direction the content travels as it fades in. */
  direction?: Direction;
  /** Seconds to wait before starting. */
  delay?: number;
  /** Seconds the movement takes. */
  duration?: number;
  /** Pixels travelled. */
  distance?: number;
  /** Animate only the first time it is seen. */
  once?: boolean;
  /** How much of the element must be visible, 0 to 1. */
  amount?: number;
  /** `inView` waits for a scroll; `load` runs on first paint. */
  trigger?: "inView" | "load";
  /** The element rendered, so the wrapper can be valid where it is used. */
  as?: TagName;
  className?: string;
}) {
  const Tag = TAGS[as];

  const variants: Variants = {
    hidden: { opacity: 0, ...offsetFor(direction, distance) },
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: { duration, delay, ease: EASE },
    },
  };

  // `data-reveal` is the hook the print and no-JavaScript rules in
  // globals.css use to force this content visible. Without them a reader
  // printing the page, or a crawler running without scripts, would get
  // everything below the fold as blank space.
  return (
    <Tag
      data-reveal
      className={className}
      variants={variants}
      initial="hidden"
      {...(trigger === "load"
        ? { animate: "visible" }
        : { whileInView: "visible", viewport: { once, amount } })}
    >
      {children}
    </Tag>
  );
}
