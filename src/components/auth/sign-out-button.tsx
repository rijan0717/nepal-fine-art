"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { logoutAction } from "@/lib/auth/actions";

/**
 * Sign out, once you have said you meant it.
 *
 * WHY ASK AT ALL. Signing out used to be a single click, and it sits
 * inside menus next to things people click often — "Orders" in the
 * account menu, and in the admin header beside the role badge. The
 * cost of a mis-click is not catastrophic but it is not nothing
 * either: an editor loses what is in an unsaved admin form, and a
 * customer is dropped out of a checkout they were part-way through.
 *
 * It is a `<form>` posting to a server action either way. Signing out
 * changes state and must not be reachable by a prefetch or a crawler
 * following a GET — the dialog is a confirmation in front of that
 * form, not a replacement for it.
 *
 * The same component serves the storefront and the admin, so the two
 * cannot drift into asking differently, or one of them not asking.
 */
export function SignOutButton({
  label,
  className,
  locale = "en",
}: {
  label: string;
  className: string;
  locale?: string;
}) {
  const [asking, setAsking] = useState(false);
  const ne = locale === "ne";

  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className={className}>
        {label}
      </button>

      {asking && (
        <ConfirmDialog
          ne={ne}
          label={label}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}

function ConfirmDialog({
  ne,
  label,
  onCancel,
}: {
  ne: boolean;
  label: string;
  onCancel: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    returnTo.current = document.activeElement;
    // Focus lands on Cancel, not on Sign out. The destructive option
    // should never be one stray Enter away.
    cancelButton.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      (returnTo.current as HTMLElement | null)?.focus?.();
    };
  }, [onCancel]);

  // Rendered into <body>, not where the button sits. The button lives
  // inside the account dropdown, and that dropdown is animated with a
  // transform — which makes it the containing block for anything
  // `position: fixed` inside it. Left in place, the backdrop covered the
  // menu and nothing else, and the dialog was clipped to the menu's
  // width. The portal is only reached after a click, so `document` is
  // always there.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      data-menu-portal=""
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (!panel.current?.contains(event.target as Node)) onCancel();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sign-out-title"
        className="relative w-full max-w-sm border border-line bg-paper p-6 shadow-[0_24px_64px_rgba(28,25,23,0.2)]"
      >
        <button
          type="button"
          onClick={onCancel}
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
          <span className="sr-only">{ne ? "बन्द गर्नुहोस्" : "Close"}</span>
        </button>

        <h2 id="sign-out-title" className="text-xl text-ink pr-8">
          {ne ? "साइन आउट गर्ने हो?" : "Sign out?"}
        </h2>

        <p className="mt-2 text-sm text-ink-muted">
          {ne
            ? "तपाईंको कार्ट यही ब्राउजरमा सुरक्षित रहन्छ। नसुरक्षित फारममा लेखिएका कुरा भने हराउँछन्।"
            : "Your cart stays in this browser. Anything typed into a form and not yet saved will be lost."}
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelButton}
            type="button"
            onClick={onCancel}
            className="border border-line px-4 py-2.5 text-sm text-ink hover:border-ink transition-colors"
          >
            {ne ? "रद्द गर्नुहोस्" : "Cancel"}
          </button>

          {/* The real control. A form posting to the server action, as
              it was before the dialog was put in front of it. */}
          <form action={logoutAction}>
            <button
              type="submit"
              className="bg-ink text-paper px-4 py-2.5 text-sm hover:bg-deep transition-colors"
            >
              {label}
            </button>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
}
