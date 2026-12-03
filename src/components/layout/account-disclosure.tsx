"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The open/close behaviour for the account menu.
 *
 * A disclosure rather than an ARIA menu. A real `role="menu"` carries
 * arrow-key navigation, typeahead and focus management that browsers do
 * not provide and that is easy to implement badly; a button that shows
 * a short list of links is a disclosure, and a plain list of links is
 * what a screen reader handles best.
 *
 * Closes on Escape, on a click outside, and on focus leaving — the three
 * ways a person actually finishes with a menu. Escape returns focus to
 * the button, so a keyboard user is not dropped at the top of the page.
 */
export function AccountDisclosure({
  label,
  signedIn,
  children,
}: {
  label: string;
  signedIn: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div
      ref={wrapper}
      className="relative"
      // Tabbing past the last item should close it, the same as clicking
      // away would. `relatedTarget` is where focus is going.
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink transition-colors"
      >
        {label}
        {/* Marks a signed-in session without spelling it out in the tight
            header. The accessible name below carries the meaning. */}
        {signedIn && (
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-available"
          />
        )}
        <span className="sr-only">{signedIn ? " (signed in)" : ""}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 10 6"
          className={`w-2.5 h-1.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M1 1l4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-52 border border-line bg-paper shadow-[0_12px_32px_rgba(28,25,23,0.1)] py-1 z-50">
          {children}
        </div>
      )}
    </div>
  );
}
