"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The dialog shell every modal on the storefront is built from.
 *
 * Lifted out of the review form's "please create an account" dialog, which
 * had all of this correct and was about to be copied wholesale for the auth
 * modal. The behaviour below is the part that is easy to get wrong and easy
 * to forget, so it lives in one place:
 *
 *   - Focus moves into the dialog on open and returns to whatever opened it
 *     on close, so a keyboard user is not dropped at the top of the page.
 *   - Escape closes it.
 *   - The page behind does not scroll while it is open.
 *   - A click that both STARTS and ENDS on the backdrop closes it. A drag
 *     that began inside the panel does not, which is what stops selecting
 *     text in a field from dismissing the thing you are typing into.
 *
 * `aria-modal` with `role="dialog"` is what tells a screen reader that the
 * rest of the page is inert while this is up.
 */
export function ModalShell({
  titleId,
  onClose,
  closeLabel,
  children,
  width = "sm",
  autoFocus = "close",
}: {
  /** id of the heading inside, for `aria-labelledby`. */
  titleId: string;
  onClose: () => void;
  closeLabel: string;
  children: ReactNode;
  width?: "sm" | "md";
  /** A form wants its first field; a prompt wants the way out. */
  autoFocus?: "close" | "first-field";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    returnTo.current = document.activeElement;

    if (autoFocus === "first-field") {
      const field = panel.current?.querySelector<HTMLElement>(
        "input:not([type=hidden]), textarea, select",
      );
      (field ?? closeButton.current)?.focus();
    } else {
      closeButton.current?.focus();
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      (returnTo.current as HTMLElement | null)?.focus?.();
    };
  }, [onClose, autoFocus]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (!panel.current?.contains(event.target as Node)) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative my-auto w-full ${
          width === "md" ? "max-w-md" : "max-w-sm"
        } border border-line bg-paper p-6 shadow-[0_24px_64px_rgba(28,25,23,0.2)]`}
      >
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 text-ink-faint hover:text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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

        {children}
      </div>
    </div>
  );
}
