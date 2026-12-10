"use client";

import { useId, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Collapse } from "@/components/animations";
import { EASE } from "@/components/animations/motion-tokens";

/**
 * One group of filters in the panel — Category, Theme, Size, Colour.
 *
 * WHY THIS IS NO LONGER `<details>`. The native element was the right
 * answer right up until the group had to animate: `<details>` snaps, and
 * nothing a stylesheet can say about it changes that in every browser we
 * support. So the state moved into React and the panel moved into
 * `Collapse`, which is the project's one sanctioned height animation and
 * already handles the closing half — the part a bare `{open && …}` cannot
 * animate because React has removed the node before an exit could run.
 *
 * What the native element gave for free is paid for by hand here, and the
 * list is short because it has to be complete: a real `<button>`, so it is
 * reachable by keyboard and announced as a control; `aria-expanded`, so a
 * screen reader is told whether the group is open; and `aria-controls`
 * pointing at the panel it opens. Find-in-page can no longer open a
 * collapsed group — that is the one thing genuinely lost, and the groups
 * open by default, so it costs a visitor nothing until they close one.
 *
 * The CONTENT is server-rendered and passed through as children: the
 * options are still plain links built on the server, and none of that
 * markup joins the bundle.
 */
export function FilterGroup({
  heading,
  defaultOpen = true,
  children,
}: {
  heading: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const reduced = useReducedMotion();

  return (
    <div className="border-b border-line">
      <button
        type="button"
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-sm uppercase tracking-wider text-ink-faint transition-colors hover:text-ink"
      >
        {heading}
        {/* A chevron rather than the plus used elsewhere in the project.
            This panel already carries a cross — the one that dismisses the
            sheet on a phone — and a plus turned 45 degrees is that cross,
            a thumb's width away from it. The marker is driven by the same
            flag as the panel, so the two cannot disagree, which is the
            usual bug in a hand-built accordion. */}
        <motion.span
          aria-hidden="true"
          animate={{ rotate: open ? 0 : 180 }}
          transition={{ duration: reduced ? 0 : 0.28, ease: EASE }}
          className="shrink-0"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 15 6-6 6 6" />
          </svg>
        </motion.span>
      </button>

      {/* Padding on the inner box, not the animated wrapper, or the group
          cannot close flush. */}
      <Collapse open={open} id={panelId} className="pb-4">
        {children}
      </Collapse>
    </div>
  );
}
