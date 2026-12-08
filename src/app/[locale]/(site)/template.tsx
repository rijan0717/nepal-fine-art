"use client";

import { motion } from "motion/react";

/**
 * The page-change animation.
 *
 * A `template` rather than a `layout`: a layout is preserved across
 * navigations and would animate once, ever. A template is given a fresh
 * instance on every route change, which is precisely what makes the
 * animation replay — and also why state must never live here.
 *
 * IT SITS UNDER `(site)`, NOT AT THE ROOT, and the difference is load
 * bearing. A template at the root would wrap the header and the footer
 * too, which means (a) the navigation would fade out and back in on every
 * click, and (b) `transform` on an ancestor makes that ancestor the
 * containing block for any `position: fixed` descendant — which would
 * reattach the mobile navigation drawer and the wishlist drawer to this
 * box instead of to the viewport. Scoped here it wraps only the page
 * content inside `<main>`, and the chrome stays still and stays fixed.
 * Move this file up one level only if the admin should animate too, and
 * check both drawers afterwards.
 *
 * `overflow-x: clip` contains the sideways travel of `direction="left"`
 * and `direction="right"` reveals, which would otherwise widen the
 * document and put a horizontal scrollbar at the bottom of the window for
 * the half-second they are off to one side. `clip` rather than `hidden`
 * deliberately: `hidden` makes this a scroll container, and a scroll
 * container between the sticky header and the page would stop the header
 * sticking.
 */
export default function SiteTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  // No reduced-motion branch here on purpose: `MotionProvider` drops the
  // `y` for anyone who asks for less motion and leaves the fade. Deciding
  // it in this component would mean deciding it during render, and the
  // server has no media query to read.
  return (
    <motion.div
      className="overflow-x-clip"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
