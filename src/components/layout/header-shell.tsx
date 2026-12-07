"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { CART_FLY_EVENT } from "@/lib/cart/fly";
import { WISHLIST_FLY_EVENT } from "@/lib/wishlist/store";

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

/**
 * Sticky site header and mobile right-side slide-over navigation drawer.
 *
 * Uses a portal to `document.body` while open (matching `CartDrawer` and
 * `WishlistDrawer`) so `backdrop-blur` on the sticky header never traps the
 * fixed side panel height.
 */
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
  const [flyLanding, setFlyLanding] = useState(false);

  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  const setOpen = useCallback(
    (next: boolean) => setOpenedOn(next ? pathname : null),
    [pathname],
  );

  // Bounce the mobile 3-line menu icon when an artwork/heart flies to it.
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    function onFly() {
      timers.push(setTimeout(() => setFlyLanding(true), 580));
      timers.push(setTimeout(() => setFlyLanding(false), 960));
    }
    window.addEventListener(CART_FLY_EVENT, onFly);
    window.addEventListener(WISHLIST_FLY_EVENT, onFly);
    return () => {
      window.removeEventListener(CART_FLY_EVENT, onFly);
      window.removeEventListener(WISHLIST_FLY_EVENT, onFly);
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  // Escape and body scroll-lock while the side drawer is open.
  useEffect(() => {
    if (!open) return;

    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, setOpen]);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        open
          ? "bg-paper border-b border-line shadow-sm"
          : scrolled
            ? "bg-paper/90 backdrop-blur-md border-b border-line"
            : "bg-transparent border-b border-transparent"
      }`}
    >
      {children}

      <div className="md:hidden">
        <button
          ref={toggle}
          type="button"
          data-mobile-menu-toggle="true"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className={`absolute top-4 right-4 w-11 h-11 grid place-items-center text-ink transition-transform duration-200 ${
            flyLanding ? "scale-125" : "scale-100"
          }`}
        >
          {/* Three bars on mobile that morph into a cross when expanded. */}
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <span aria-hidden="true" className="relative block w-5 h-4">
            <span
              className={`absolute left-0 w-5 h-[1.5px] bg-current transition-all duration-300 ${
                open ? "top-1/2 -translate-y-1/2 rotate-45" : "top-0"
              }`}
            />
            <span
              className={`absolute left-0 top-1/2 -translate-y-1/2 w-5 h-[1.5px] bg-current transition-all duration-200 ${
                open ? "opacity-0 scale-x-0" : "opacity-100 scale-x-100"
              }`}
            />
            <span
              className={`absolute left-0 w-5 h-[1.5px] bg-current transition-all duration-300 ${
                open ? "top-1/2 -translate-y-1/2 -rotate-45" : "bottom-0"
              }`}
            />
          </span>
        </button>

        {open &&
          typeof document !== "undefined" &&
          createPortal(
            <div className="fixed inset-0 z-50 md:hidden">
              {/* Backdrop closes on click or mouse-hover outside the drawer panel. */}
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => {
                  setOpen(false);
                  toggle.current?.focus();
                }}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") {
                    setOpen(false);
                  }
                }}
                className="drawer-backdrop absolute inset-0 rounded-none bg-ink/40"
              />

              <div
                id="mobile-menu"
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                className="drawer-panel absolute inset-y-0 right-0 flex w-full max-w-xs sm:max-w-sm flex-col bg-paper shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-line px-6 py-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Menu
                  </span>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => {
                      setOpen(false);
                      toggle.current?.focus();
                    }}
                    className="grid h-9 w-9 place-items-center rounded-lg text-ink hover:bg-paper-deep transition-colors"
                  >
                    <span aria-hidden="true" className="text-lg leading-none">
                      ×
                    </span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto">{menu}</div>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </header>
  );
}
