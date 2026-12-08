"use client";

import { type Variants } from "motion/react";
import type { ReactNode } from "react";
import { TAGS, type TagName } from "./motion-tags";
import {
  DISTANCE,
  DURATION,
  EASE,
  STAGGER,
  VIEWPORT_AMOUNT,
  offsetFor,
  type Direction,
} from "./motion-tokens";

/**
 * A list or grid whose children arrive one after another.
 *
 * `Stagger` animates nothing itself. It owns the timing and the trigger,
 * and motion propagates the `hidden` and `visible` states down to any
 * `StaggerItem` beneath it — which is why `StaggerItem` has no
 * `whileInView` of its own. Giving each card its own viewport observer
 * would make the delay depend on where the card happened to be when it
 * crossed the fold, so a row would arrive ragged instead of in sequence.
 *
 * The pair must be used together: a `StaggerItem` with no `Stagger` above
 * it has nothing to tell it to become visible and will stay faded out.
 */
export function Stagger({
  children,
  stagger = STAGGER,
  delay = 0,
  once = true,
  amount = VIEWPORT_AMOUNT,
  trigger = "inView",
  as = "div",
  className,
}: {
  children: ReactNode;
  /** Seconds between one child starting and the next. */
  stagger?: number;
  /** Seconds before the first child starts. */
  delay?: number;
  once?: boolean;
  amount?: number;
  /** `inView` waits for a scroll; `load` runs on first paint. */
  trigger?: "inView" | "load";
  as?: TagName;
  className?: string;
}) {
  const Tag = TAGS[as];

  const variants: Variants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: stagger, delayChildren: delay },
    },
  };

  return (
    <Tag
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

/**
 * One child of a `Stagger`.
 *
 * Takes the same `direction` vocabulary as `Reveal` so a grid of cards and
 * a lone heading can be described the same way.
 */
export function StaggerItem({
  children,
  direction = "up",
  duration = DURATION,
  distance = DISTANCE,
  as = "div",
  className,
}: {
  children: ReactNode;
  direction?: Direction;
  duration?: number;
  distance?: number;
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
      transition: { duration, ease: EASE },
    },
  };

  return (
    <Tag data-reveal className={className} variants={variants}>
      {children}
    </Tag>
  );
}
