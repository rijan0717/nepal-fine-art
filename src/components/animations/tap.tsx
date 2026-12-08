"use client";

import type { ReactNode } from "react";
import { TAGS, type TagName } from "./motion-tags";
import { SPRING } from "./motion-tokens";

/**
 * Lift on hover, give under a press.
 *
 * A wrapper rather than a `motion.button`, so it can go around whatever is
 * already there — a server-rendered `ArtworkCard`, a next-intl `Link`, a
 * form's submit button — without any of them becoming client components
 * or losing their own styling.
 *
 * `inline` matters more than it looks: a `<div>` wrapped around a link in
 * a sentence makes it a block and breaks the line. Inline renders a
 * `<span>` with `inline-block`, which can be scaled — a plain inline box
 * cannot be transformed at all.
 *
 * Under reduced motion the gestures stay attached but `MotionProvider`
 * stops the scale from animating, because scale is a transform. Removing
 * the props here instead would change the markup between the server and
 * the browser — motion adds a `tabindex` to a gesture target, so the
 * server grew a stray tab stop on every card that the client then
 * disagreed with.
 *
 * `tabIndex={-1}` is that `tabindex`, pinned. The wrapper always contains
 * something already focusable — a link, a button — so letting motion make
 * the wrapper focusable too would put two tab stops on every card and
 * double the length of a keyboard pass down the gallery.
 */
export function Tap({
  children,
  hover = 1.03,
  tap = 0.95,
  inline = false,
  as,
  className,
}: {
  children: ReactNode;
  /** Scale on hover. 1 disables the lift. */
  hover?: number;
  /** Scale while held. 1 disables the press. */
  tap?: number;
  /** Render a `<span class="inline-block">` instead of a `<div>`. */
  inline?: boolean;
  /** Overrides `inline` when the surrounding markup needs a given tag. */
  as?: TagName;
  className?: string;
}) {
  const Tag = TAGS[as ?? (inline ? "span" : "div")];

  return (
    <Tag
      className={inline && !as ? `inline-block ${className ?? ""}` : className}
      tabIndex={-1}
      whileHover={{ scale: hover }}
      whileTap={{ scale: tap }}
      transition={SPRING}
    >
      {children}
    </Tag>
  );
}
