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
/**
 * Is this element part of the menu, for the purpose of "clicked away"?
 *
 * Inside the wrapper, obviously. But the sign-out confirmation is
 * rendered into <body> with a portal (the menu is transformed and
 * scrollable, which would clip a fixed-position dialog to the menu's
 * box), so by DOM position it is outside — and the first click on
 * "Cancel" would close the menu, unmount the button, and take the dialog
 * with it. Anything marked `data-menu-portal` counts as inside.
 */
function belongsToMenu(wrapper: HTMLElement | null, target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  if (wrapper?.contains(target)) return true;
  const element = target instanceof Element ? target : target.parentElement;
  return Boolean(element?.closest("[data-menu-portal]"));
}

export function AccountDisclosure({
  label,
  subtitle,
  signedIn,
  children,
}: {
  label: string;
  subtitle?: string;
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
      if (belongsToMenu(wrapper.current, event.target)) return;
      setOpen(false);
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
        if (belongsToMenu(event.currentTarget, event.relatedTarget)) return;
        setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="relative flex items-center gap-1 text-ink-muted hover:text-ink transition-colors"
      >
        {/* An icon, matching the cart beside it. The label used to be the
            visitor's first name, which made the header's width depend on
            who was reading it — "Bishnu" and "Kristiina" push the rest of
            the row to different places. The name is still the accessible
            name and still the first line of the open menu. */}
        <AccountIcon />
        <span className="sr-only">
          {label}
          {signedIn ? " (signed in)" : ""}
        </span>

        {/* Marks a signed-in session without spelling it out in the tight
            header. The accessible name above carries the meaning. */}
        {signedIn && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-0.5 w-1.5 h-1.5 rounded-full bg-available"
          />
        )}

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
        <div
          className={`absolute left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-0 top-full mt-2 ${
            signedIn ? "w-72" : "w-52"
          } max-w-[calc(100vw-3rem)] max-h-[60dvh] overflow-y-auto rounded-lg border border-line bg-paper shadow-[0_12px_32px_rgba(28,25,23,0.12)] py-1 z-50`}
        >
          {/* The name the button no longer shows. Worth a line here,
              where there is room for it and where it confirms whose
              account the menu is about to act on. */}
          <div className="px-4 py-2.5 border-b border-line">
            <p className="text-xs font-bold uppercase tracking-wider text-ink">
              {label}
            </p>
            {subtitle && (
              <p className="mt-0.5 text-xs text-ink-muted truncate">{subtitle}</p>
            )}
          </div>
          {children}
        </div>
      )}
    </div>
  );
}

/** Inline, for the same reason the cart's is: one icon, no dependency. */
function AccountIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}
