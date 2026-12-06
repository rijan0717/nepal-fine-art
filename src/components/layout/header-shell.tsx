"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";

/**
 * The sticky behaviour and the mobile menu.
 *
 * A thin client wrapper so the header itself can stay a Server Component:
 * the navigation, the account state and the translations all render on
 * the server, and only the two things that genuinely need the browser —
 * "have we scrolled" and "is the menu open" — live here.
 *
 * The header is transparent over the dark hero and gains a blurred, solid
 * background once the page scrolls, so the navigation stays legible over
 * artwork without a permanent bar sitting on top of it.
 */
/**
 * Whether the page has scrolled past the header.
 *
 * An external store rather than an effect that writes state on mount:
 * the scroll position lives in the browser, not in React, and reading it
 * into state is the cascading-render pattern React now warns about. The
 * server snapshot is `false` — at the top of the page, which is where
 * every page starts.
 */
function subscribeScroll(listener: () => void): () => void {
  window.addEventListener("scroll", listener, { passive: true });
  return () => window.removeEventListener("scroll", listener);
}

function useScrolled(): boolean {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 8,
    () => false,
  );
}

export function HeaderShell({
  children,
  menu,
}: {
  children: React.ReactNode;
  /** The panel revealed by the hamburger on a narrow screen. */
  menu: React.ReactNode;
}) {
  const scrolled = useScrolled();
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  /**
   * The menu's open state, tagged with the page it was opened on.
   *
   * Navigating with the menu open must close it, or the panel sits over
   * the page the person just asked for. Tagging derives that on the next
   * render instead of writing state from an effect, which would be a
   * cascading render — the same pattern as the checkout hold.
   */
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  // Stable across renders, so the Escape handler below can depend on it
  // without re-subscribing on every keystroke elsewhere on the page.
  const setOpen = useCallback(
    (next: boolean) => setOpenedOn(next ? pathname : null),
    [pathname],
  );

  // Escape closes, and focus returns to the control that opened it —
  // otherwise a keyboard user is dropped at the top of the document.
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        scrolled || open
          ? "bg-paper/85 backdrop-blur-md border-b border-line"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      {children}

      <div className="md:hidden">
        <button
          ref={toggle}
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="absolute top-4 right-4 w-11 h-11 grid place-items-center text-ink"
        >
          {/* Two bars that become a cross. Drawn rather than an icon font,
              so it inherits colour and needs no extra request. */}
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <span aria-hidden="true" className="relative block w-5 h-4">
            <span
              className={`absolute left-0 w-5 h-px bg-current transition-transform duration-300 ${
                open ? "top-1/2 rotate-45" : "top-0.5"
              }`}
            />
            <span
              className={`absolute left-0 w-5 h-px bg-current transition-transform duration-300 ${
                open ? "top-1/2 -rotate-45" : "bottom-0.5"
              }`}
            />
          </span>
        </button>

        {/*
          Kept mounted and animated with CSS grid-template-rows + opacity/transform
          so clicking the mobile menu smoothly expands and collapses both ways.
        */}
        <div
          id="mobile-menu"
          ref={panel}
          aria-hidden={!open}
          inert={!open || undefined}
          className={`grid overflow-hidden border-t bg-paper transition-[grid-template-rows,opacity,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            open
              ? "grid-rows-[1fr] opacity-100 border-line pointer-events-auto"
              : "grid-rows-[0fr] opacity-0 border-transparent pointer-events-none"
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              className={`max-h-[calc(100dvh-4.5rem)] overflow-y-auto transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                open ? "translate-y-0" : "-translate-y-2"
              }`}
            >
              {menu}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
