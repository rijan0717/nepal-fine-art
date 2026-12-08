"use client";

import { motion } from "motion/react";

/**
 * The elements an animation wrapper is allowed to be.
 *
 * A wrapper that can only ever be a `<div>` forces invalid markup the
 * moment it is used inside a list or a definition list — a `<div>` between
 * `<ul>` and `<li>` is not valid HTML, and the browser's own parser will
 * move it, which is exactly the kind of thing that breaks hydration.
 *
 * A closed map rather than an open `as: keyof JSX.IntrinsicElements`:
 * `motion.create()` on an arbitrary string at render time would build a new
 * component on every render and remount the subtree underneath it.
 */
export const TAGS = {
  div: motion.div,
  span: motion.span,
  section: motion.section,
  ul: motion.ul,
  ol: motion.ol,
  li: motion.li,
  dl: motion.dl,
  header: motion.header,
  article: motion.article,
  figure: motion.figure,
} as const;

export type TagName = keyof typeof TAGS;
