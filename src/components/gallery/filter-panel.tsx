"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { EASE, SPRING } from "@/components/animations/motion-tokens";

/**
 * The shell around the gallery's filters.
 *
 * WHY THIS IS THE ONLY CLIENT CODE AROUND THEM. Every control inside is
 * still a plain link rendered on the server, for the reasons written on the
 * groups themselves — a filtered view has to be crawlable, shareable and
 * reachable with the back button. What this component owns is one thing the
 * URL has no business holding: whether the panel is open on a phone.
 *
 * TWO SHAPES, ONE SET OF CHILDREN.
 *
 * Above `lg` the filters are a column beside the results and are simply
 * always there. Below it they are a sheet that rises from the bottom of the
 * screen, because the column is roughly two screens tall and, left in the
 * flow, it would open the gallery on a list of filters with the first work
 * somewhere below. A sheet also puts the controls where a thumb is, which a
 * panel at the top of a long page does not.
 *
 * The children are rendered ONCE, into whichever shape is current, rather
 * than into both with one hidden. Two copies of every filter link is two of
 * every id and two of every anchor for anything reading the page.
 * `compact` is false until the component has mounted, so the server and the
 * first client render agree and the desktop column — the one a crawler
 * reads — is what gets rendered on the server.
 */
export function FilterPanel({
  title,
  showLabel,
  closeLabel,
  doneLabel,
  activeCount,
  clearSlot,
  children,
}: {
  title: string;
  /** On the button that opens the sheet. */
  showLabel: string;
  closeLabel: string;
  /** On the button that dismisses the sheet once they have chosen. */
  doneLabel: string;
  /** How many facets are narrowing the results right now. */
  activeCount: number;
  /** The "clear filters" link, built on the server. Absent when nothing is
   *  filtered, so the panel never offers to undo nothing. */
  clearSlot?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const compact = useCompactViewport();

  // A viewport that grows past the breakpoint takes the sheet with it: the
  // filters are already on the page as a column, so there is nothing left
  // for it to show.
  const sheetOpen = compact && open;
  const reduced = useReducedMotion();

  const sheet = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Element | null>(null);

  // Keyed to the SHEET, not to `open`: a desktop visitor whose window was
  // narrow a moment ago must not be left with a locked page and the focus
  // trapped in a dialog that is no longer rendered.
  useEffect(() => {
    if (!sheetOpen) return;

    returnTo.current = document.activeElement;
    closeButton.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);

    // The gallery behind must not scroll while the sheet is over it.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      (returnTo.current as HTMLElement | null)?.focus?.();
    };
  }, [sheetOpen]);

  const heading = (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-sm uppercase tracking-wider text-ink-faint">
        {title}
        {activeCount > 0 && (
          <span className="ml-2 text-ink">({activeCount})</span>
        )}
      </h2>
      {clearSlot}
    </div>
  );

  return (
    <>
      {/* The column. Hidden rather than unmounted below `lg`, so the markup
          a crawler reads is the same markup a desktop visitor gets. */}
      <aside
        aria-label={title}
        className="hidden lg:block lg:sticky lg:top-24 lg:self-start"
      >
        <div className="border-b border-line pb-3">{heading}</div>
        {!compact && children}
      </aside>

      {/* The button that opens the sheet. It carries the count, because a
          visitor who has scrolled past the top of the gallery has no other
          way of knowing the results are already narrowed. */}
      <div className="mb-6 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={sheetOpen}
          className="flex w-full items-center justify-between gap-4 rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm text-ink transition-colors hover:border-[#0a0a0a]"
        >
          <span className="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-ink-faint"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            {showLabel}
          </span>
          {activeCount > 0 && (
            <span className="rounded-full bg-[#0a0a0a] px-2 py-0.5 text-xs text-white tabular-nums">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.15 : 0.25, ease: EASE }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[60] bg-ink/40 lg:hidden"
            />

            {/*
                The sheet.

                It travels on `y` alone — a transform, so the whole rise is
                composited and a phone keeps it at sixty frames while a long
                list of filters sits inside it. A spring rather than a
                duration, because a sheet that arrives with weight reads as a
                thing being pulled up rather than a box being faded in.

                Reduced motion gets the same sheet without the journey.
              */}
            <motion.div
              key="sheet"
              ref={sheet}
              role="dialog"
              aria-modal="true"
              aria-label={title}
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={reduced ? { opacity: 1 } : { y: 0 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={
                reduced
                  ? { duration: 0.15, ease: EASE }
                  : { ...SPRING, damping: 32 }
              }
              // A link inside the sheet has done what the sheet was
              // opened for, so the sheet gets out of the way and the
              // visitor lands on their results rather than on the panel
              // they just used. Delegated, so every group's links are
              // covered and none of them has to know it is in a sheet.
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) {
                  setOpen(false);
                }
              }}
              className="fixed inset-x-0 bottom-0 z-[70] flex max-h-[85dvh] flex-col rounded-t-2xl bg-paper shadow-[0_-16px_48px_rgba(28,25,23,0.22)] lg:hidden"
            >
              {/* The grab handle. Decorative — the sheet is dismissed by
                    the backdrop, the cross, Escape or the button at the
                    foot — but it is what tells a thumb this is a sheet. */}
              <span
                aria-hidden="true"
                className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-stone-300"
              />

              <div className="flex items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-3">
                <div className="min-w-0 flex-1">{heading}</div>
                <button
                  ref={closeButton}
                  type="button"
                  onClick={() => setOpen(false)}
                  className="-mr-1 -mt-1 p-1 text-ink-faint transition-colors hover:text-ink"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                  <span className="sr-only">{closeLabel}</span>
                </button>
              </div>

              {/* The only scrolling region. `overscroll-contain` stops a
                    flick at the end of the list scrolling the gallery
                    underneath. */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
                {children}
              </div>

              {/* `pb-[env(…)]` so the button clears the home indicator on
                    a phone with no bezel. */}
              <div className="shrink-0 border-t border-line px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-full bg-ink px-5 py-3 text-sm text-paper transition-colors hover:bg-deep"
                >
                  {doneLabel}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

const COMPACT_QUERY = "(max-width: 63.999rem)";

function subscribeCompact(listener: () => void): () => void {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/**
 * True below the `lg` breakpoint, and false until the component mounts.
 *
 * `useSyncExternalStore` rather than state kept in an effect, as in the
 * hero: a media query IS an external store, and reading it this way is the
 * one shape that cannot render a frame disagreeing with the browser.
 *
 * The server snapshot is false, so the server renders the COLUMN — the
 * shape a crawler should read — and the first client render agrees with it.
 * On a phone the column is hidden by CSS anyway, so nothing flashes while
 * this settles.
 *
 * The query matches Tailwind's `lg` at 64rem rather than a round 1024px.
 * The two differ as soon as a visitor has changed their browser's font
 * size, and a mismatch would show the sheet's button beside the very column
 * it exists to replace.
 */
function useCompactViewport(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(COMPACT_QUERY).matches,
    () => false,
  );
}
