"use client";

import { useId, useState } from "react";
import { fieldAria, inputClass } from "./field";

/**
 * Password input with a show/hide toggle.
 *
 * The toggle is a real `<button>` rather than an icon with a click handler,
 * so it is reachable by keyboard and announced. `aria-pressed` carries the
 * state, and the label changes with it, because "Show password" on a field
 * that is already showing is worse than no label at all.
 *
 * Revealing is `type="text"`, which means a password manager may offer to
 * save the visible value — harmless, and the alternative (a masked font) does
 * not survive autofill.
 */
export function PasswordInput({
  id,
  name = "password",
  autoComplete,
  hasError,
  hasHint,
  required = true,
  onBlur,
}: {
  id: string;
  name?: string;
  autoComplete: "current-password" | "new-password";
  hasError?: boolean;
  hasHint?: boolean;
  required?: boolean;
  /** Passed through so a form can check the password as it is left,
   *  the same way it checks every other field. */
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
}) {
  const [visible, setVisible] = useState(false);
  const labelId = useId();

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required={required}
        onBlur={onBlur}
        // Room for the toggle, so a long password does not run underneath it.
        className={`${inputClass} pr-16`}
        {...fieldAria(id, hasError, hasHint)}
      />
      <button
        type="button"
        id={labelId}
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-controls={id}
        className="absolute inset-y-0 right-0 px-3 text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
        <span className="sr-only">
          {visible ? "Hide password" : "Show password"}
        </span>
      </button>
    </div>
  );
}

/* Inline SVG rather than an icon dependency: two icons do not justify a
   package, and inlining keeps them in the critical CSS-free path. */

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7c1.8 0 3.4.6 4.8 1.4M22 12s-3.6 7-10 7c-1.8 0-3.4-.6-4.8-1.4" />
      <path d="m4 4 16 16" />
    </svg>
  );
}
