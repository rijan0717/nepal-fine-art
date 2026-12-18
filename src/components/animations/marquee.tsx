import type { CSSProperties, ReactNode } from "react";

/**
 * A band of content that slides past on its own, forever.
 *
 * Generalised out of `CategoryRail`, which proved the pattern: one CSS
 * animation on a track holding its contents twice over, translated by
 * exactly half its own width, so the second copy arrives where the first
 * began and the loop has no seam to hide. No JavaScript runs per frame
 * and no scroll position is written from a timer, so the browser keeps
 * the whole band on the compositor.
 *
 * THERE IS NO `"use client"` HERE, deliberately. Everything is CSS, so
 * the band renders on the server and ships no JavaScript at all. That is
 * only possible because nothing about it is measured: see `speed` below
 * for what that costs.
 *
 * THE SECOND COPY IS `aria-hidden` AND `inert`. It is the same content
 * again; a screen reader that announced both would read the band twice,
 * and a keyboard user would tab through it twice. `inert` rather than
 * `tabIndex={-1}` on each child, because the children are arbitrary here
 * and a primitive cannot reach inside them.
 *
 * STOPPING IT. Movement that starts on its own and lasts more than five
 * seconds needs a way to stop it (WCAG 2.2.2). There are three: the
 * animation pauses while the pointer is over the band, it pauses while
 * anything inside it has focus — including the band itself, which is
 * focusable — and under `prefers-reduced-motion` it never starts. In
 * that last case the band becomes an ordinary horizontal scroller, which
 * is also what it degrades to where CSS animations are unsupported.
 *
 * THE BAND IS FOCUSABLE, and that is not decoration. Once it is still it
 * is a scrolling region, and a region that scrolls has to be reachable
 * by keyboard or its tail is unreadable without a mouse (axe
 * `scrollable-region-focusable`, WCAG 2.1.1). `CategoryRail` never hit
 * this because every tile in it is a link, so the region already had
 * focusable content; a band of plain words has none, which is how this
 * surfaced on the Nepali home page and not the English one.
 *
 * A FOCUSABLE REGION NEEDS A NAME, so `label` is required rather than
 * optional. An unnamed tab stop that announces only "group" is a worse
 * outcome than the violation it fixes.
 */
export function Marquee({
  children,
  speed = 60,
  direction = "left",
  gap = "2.5rem",
  label,
  className = "",
  itemsClassName = "",
}: {
  /**
   * Rendered twice: once for the reader, once for the eye. Must be
   * side-effect free, since it is evaluated two times per paint.
   */
  children: ReactNode;
  /**
   * Seconds for one complete pass.
   *
   * TIME, NOT SPEED — which matters because the content is translated
   * text. A band whose Nepali row is half the width of its English one
   * will drift at half the pixels per second for the same `speed`. The
   * alternative is measuring the track in the browser and dividing, and
   * that would cost this component its server rendering for a difference
   * most visitors never see twice. Call sites that care should pass a
   * per-locale value rather than make every other band pay for it.
   */
  speed?: number;
  /** Which way the band travels. */
  direction?: "left" | "right";
  /** Space between one item and the next, as any CSS length. */
  gap?: string;
  /**
   * The band's accessible name, and not optional: the band is a focusable
   * scrolling region, so it is a tab stop, and a tab stop that announces
   * nothing but "group" is noise. Name it for what it holds.
   */
  label: string;
  className?: string;
  /** Classes for the row holding the items, e.g. `items-baseline`. */
  itemsClassName?: string;
}) {
  const style = {
    "--marquee-duration": `${speed}s`,
    "--marquee-direction": direction === "right" ? "reverse" : "normal",
    "--marquee-gap": gap,
  } as CSSProperties;

  const copy = (
    <div className={`flex shrink-0 items-center gap-[var(--marquee-gap)] ${itemsClassName}`}>
      {children}
    </div>
  );

  return (
    // `group` so the pause rules below can hang off hover and focus, and
    // `overflow-x-auto` so the band is still readable by hand once the
    // animation is off. The negative margin and matching padding let the
    // band bleed to the edge of a padded container without clipping a
    // focus ring on the first item.
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className={`group relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      <div
        style={style}
        className="marquee-track flex w-max gap-[var(--marquee-gap)] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]"
      >
        {copy}
        <div aria-hidden="true" inert className="contents">
          {copy}
        </div>
      </div>
    </div>
  );
}
