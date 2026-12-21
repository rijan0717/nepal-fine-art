"use client";

import { type Variants } from "motion/react";
import { Children, type ReactNode } from "react";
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
 *
 * A NEW LIST IS A NEW ARRIVAL. The gallery grid stays mounted when the
 * visitor changes a filter or a sort: React keeps the element, the
 * router swaps the children. With `once`, the container's own in-view
 * trigger had already fired, so cards carried over from the previous
 * list stayed visible — and cards new to the list mounted in their
 * `hidden` state with nothing left to tell them otherwise. The result
 * was a grid with holes in it, and which holes depended on which filter
 * the visitor had come from. The element is therefore keyed on the
 * identity of its children: when the set of keys changes, it remounts
 * and the whole list arrives again, exactly as it would on a fresh page.
 *
 * A LONG LIST ARRIVES IN THE SAME TIME AS A SHORT ONE. A fixed gap
 * between items means twenty-four cards take two and a half seconds,
 * most of it spent on cards below the fold while the ones on screen
 * trickle in. The gap is capped so the whole sequence fits inside
 * `SEQUENCE`; a short list keeps the house gap, a long one tightens it.
 * A gap passed explicitly is honoured as given — that is the call site
 * asking for a different pace on purpose.
 */
export function Stagger({
  children,
  stagger,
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

  const list = Children.toArray(children);
  // `toArray` prefixes keys, which is fine: the signature only has to
  // change when the list does. Children without keys contribute their
  // position, so a static list still has a stable signature.
  const identity = list.map((child, i) => (isKeyed(child) ? child.key : i)).join("|");

  const gap =
    stagger ?? Math.min(STAGGER, list.length > 0 ? SEQUENCE / list.length : STAGGER);

  const variants: Variants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: gap, delayChildren: delay },
    },
  };

  return (
    <Tag
      key={identity}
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

/** The longest a staggered list may take to start every child, in seconds. */
const SEQUENCE = 1.2;

function isKeyed(child: unknown): child is { key: string | number } {
  return (
    typeof child === "object" &&
    child !== null &&
    "key" in child &&
    (child as { key: unknown }).key !== null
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
