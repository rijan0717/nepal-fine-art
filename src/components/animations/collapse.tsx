"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE } from "./motion-tokens";

/**
 * An accordion panel that animates open AND closed.
 *
 * The closing half is the reason this exists. A panel rendered as
 * `{open && <div/>}` disappears the instant the flag flips, however
 * carefully its opening was animated, because React has already removed it
 * from the tree by the time any exit could run. `AnimatePresence` keeps the
 * element mounted until its exit animation has finished.
 *
 * THIS IS THE ONE PLACE THAT ANIMATES SOMETHING OTHER THAN TRANSFORM AND
 * OPACITY. Height is laid out, not composited, so it is the expensive kind
 * of animation — but an accordion that does not change height does not
 * open, and the alternative of animating a scale leaves the content
 * squashed and the text illegible on the way. Panels here hold a few links
 * or a paragraph, so the layout cost is small and bounded.
 *
 * `initial={false}` stops every closed panel on the page from playing its
 * opening animation during hydration.
 */
export function Collapse({
  open,
  children,
  className,
  id,
  duration = 0.28,
}: {
  open: boolean;
  children: ReactNode;
  /** Classes for the inner box. Padding belongs here, not on the
   *  animated wrapper, where it would stop the panel closing flush. */
  className?: string;
  id?: string;
  duration?: number;
}) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: reduced ? 0.15 : duration, ease: EASE }}
          style={{ overflow: "hidden" }}
        >
          <div className={className}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
