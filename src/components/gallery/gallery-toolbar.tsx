"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { EASE } from "@/components/animations/motion-tokens";

/**
 * How the results are laid out, and in what order.
 *
 * EVERY CONTROL HERE IS A LINK. The pills above it are links for the
 * reasons written on the filter row — a filtered view has to be
 * crawlable, shareable and reachable with the back button — and a sort
 * menu that worked by posting to a router would be the one control on
 * this page whose state could not be sent to somebody else. The only
 * thing this component owns is whether the menu is open.
 *
 * The href for each option is built on the server, by the same helper
 * that builds the filter pills, so choosing "price, low to high" cannot
 * quietly discard the category the visitor already chose.
 */

export type ToolbarHref = {
  pathname: "/artworks";
  query: Record<string, string>;
};

export type SortOption = {
  value: string;
  label: string;
  href: ToolbarHref;
};

export function GalleryToolbar({
  view,
  gridHref,
  listHref,
  sort,
  sortOptions,
  labels,
}: {
  view: "grid" | "list";
  gridHref: ToolbarHref;
  listHref: ToolbarHref;
  /** The value currently in the query, already normalised. */
  sort: string;
  sortOptions: SortOption[];
  labels: {
    /** Names the whole row for a screen reader. */
    region: string;
    gridView: string;
    listView: string;
    sortBy: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapper = useRef<HTMLDivElement>(null);

  const current =
    sortOptions.find((option) => option.value === sort) ?? sortOptions[0];

  // A click anywhere else closes it, which is the behaviour every menu on
  // the web has and the one nobody thinks to add.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      role="group"
      aria-label={labels.region}
      className="mb-6 flex items-center justify-end gap-2 sm:mb-8 sm:gap-3"
    >
      {/* The two layouts. Links, so a visitor who prefers the list keeps
          it in a bookmark rather than re-choosing it on every visit. */}
      <div className="flex items-center gap-1.5">
        <ViewLink
          href={gridHref}
          active={view === "grid"}
          label={labels.gridView}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
            <rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor" />
            <rect x="13" y="3" width="8" height="8" rx="1.5" fill="currentColor" />
            <rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" />
            <rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor" />
          </svg>
        </ViewLink>

        <ViewLink
          href={listHref}
          active={view === "list"}
          label={labels.listView}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </ViewLink>
      </div>

      <div ref={wrapper} className="relative">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={menuId}
          className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-ink transition-colors hover:border-[#0a0a0a] sm:text-sm"
        >
          <span className="text-ink-faint">{labels.sortBy}</span>
          <span className="font-medium">{current?.label}</span>
          {/* Rotates rather than swapping glyph, so the control reads as
              one thing turning instead of two icons alternating. */}
          <motion.svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 text-ink-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <path d="M6 9l6 6 6-6" />
          </motion.svg>
        </button>

        <AnimatePresence>
          {open && (
            <motion.ul
              id={menuId}
              aria-label={labels.sortBy}
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.18, ease: EASE }}
              style={{ transformOrigin: "top right" }}
              className="absolute right-0 top-[calc(100%+0.375rem)] z-30 w-56 overflow-hidden rounded-lg border border-stone-200 bg-white py-1 shadow-[0_16px_36px_-12px_rgba(28,25,23,0.3)]"
            >
              {sortOptions.map((option, index) => {
                const isActive = option.value === current?.value;
                return (
                  <motion.li
                    key={option.value}
                    // Each line arrives a beat after the one above it, so
                    // the menu reads top to bottom the way it is about to
                    // be read. 25ms, not 100: a six-item menu staggered at
                    // reveal speed is half a second of waiting to click.
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.2,
                      ease: EASE,
                      delay: index * 0.025,
                    }}
                  >
                    <Link
                      href={option.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive ? "true" : undefined}
                      className={`block px-4 py-2.5 text-sm transition-colors ${
                        isActive
                          ? "font-semibold text-ink"
                          : "text-ink-muted hover:bg-stone-50 hover:text-ink"
                      }`}
                    >
                      {option.label}
                    </Link>
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * One layout button.
 *
 * `aria-current` and not `aria-pressed`: these are links, and the chosen
 * one is the view being shown, not a toggle left in a down state. The
 * icon alone is the visible label, so the name lives on the link.
 */
function ViewLink({
  href,
  active,
  label,
  children,
}: {
  href: ToolbarHref;
  active: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? "true" : undefined}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
        active
          ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
          : "border-stone-300 bg-white text-ink-muted hover:border-[#0a0a0a] hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}
