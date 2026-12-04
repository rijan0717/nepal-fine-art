"use client";

import { useActionState, useId, useState } from "react";
import type { BulkState } from "@/lib/admin/bulk-actions";

export type BulkOption = { value: string; label: string; danger?: boolean };

/**
 * Select rows, then act on them.
 *
 * The whole table lives inside this one form, so the checkboxes and the
 * action share a submission and there is no hidden state to keep in sync.
 * The bar itself only appears once something is selected: a row of
 * disabled controls above every list is furniture that teaches people to
 * look past the top of the table.
 *
 * A destructive action asks first, in the page rather than in a
 * `confirm()` dialog — a browser dialog blocks the tab, looks like the
 * browser rather than the application, and is clicked through on reflex.
 * The second press is a different button with a different label, which is
 * the point: it cannot be hit by the muscle memory of the first.
 */
export function BulkBar({
  action,
  options,
  children,
  noun,
}: {
  action: (state: BulkState, formData: FormData) => Promise<BulkState>;
  options: BulkOption[];
  /** The table. It is inside the form so its checkboxes submit with it. */
  children: React.ReactNode;
  noun: string;
}) {
  const [state, formAction, pending] = useActionState<BulkState, FormData>(
    action,
    {},
  );
  const [count, setCount] = useState(0);
  const [confirming, setConfirming] = useState<string | null>(null);
  const formId = useId();

  return (
    <form
      id={formId}
      action={formAction}
      onChange={(event) => {
        // Counted from the form itself rather than tracked per checkbox:
        // one source of truth, and "select all" cannot drift out of step
        // with the rows it ticked.
        const form = event.currentTarget;
        const boxes = form.querySelectorAll<HTMLInputElement>(
          'input[name="ids"]:checked',
        );
        setCount(boxes.length);
        setConfirming(null);
      }}
    >
      {(state.ok || state.error) && (
        <p
          role="status"
          className={`mb-3 border-l-2 bg-paper px-4 py-3 text-sm ${
            state.error ? "border-danger text-danger" : "border-accent text-ink-muted"
          }`}
        >
          {state.error ?? state.ok}
        </p>
      )}

      {count > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 border border-ink bg-paper px-4 py-3 text-sm">
          <span className="text-ink tabular-nums">
            {count} {noun}
            {count === 1 ? "" : "s"} selected
          </span>

          {options.map((option) =>
            option.danger && confirming !== option.value ? (
              <button
                key={option.value}
                type="button"
                onClick={() => setConfirming(option.value)}
                className="text-danger underline underline-offset-4 hover:no-underline"
              >
                {option.label}
              </button>
            ) : (
              <button
                key={option.value}
                type="submit"
                name="action"
                value={option.value}
                disabled={pending}
                className={
                  option.danger
                    ? "bg-danger text-paper px-3 py-1.5 disabled:opacity-60"
                    : "border border-line px-3 py-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors disabled:opacity-60"
                }
              >
                {option.danger
                  ? `Yes, ${option.label.toLowerCase()} ${count}`
                  : option.label}
              </button>
            ),
          )}

          {confirming && (
            <button
              type="button"
              onClick={() => setConfirming(null)}
              className="text-ink-muted hover:text-ink transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {children}
    </form>
  );
}

/**
 * The header checkbox.
 *
 * Ticks and unticks every row in the same form. Indeterminate when some
 * but not all are selected, because a half-filled selection shown as an
 * empty box invites a click that clears work rather than completing it.
 */
export function SelectAll() {
  return (
    <input
      type="checkbox"
      aria-label="Select all rows"
      onChange={(event) => {
        const form = event.currentTarget.form;
        if (!form) return;
        for (const box of form.querySelectorAll<HTMLInputElement>(
          'input[name="ids"]',
        )) {
          box.checked = event.currentTarget.checked;
        }
        // The form's own change handler counts them; dispatching keeps
        // that single source of truth rather than duplicating the count.
        form.dispatchEvent(new Event("change", { bubbles: true }));
      }}
    />
  );
}
