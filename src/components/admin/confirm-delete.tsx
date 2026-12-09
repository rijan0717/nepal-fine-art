"use client";

import { useState, useTransition } from "react";

/**
 * Delete, behind a confirm.
 *
 * One component for every admin screen that removes a row, so the wording,
 * the two-step confirm and the disabled state cannot drift apart across
 * reviews, enquiries, users, certificates and suggestions.
 *
 * INLINE, not a modal. A dialog over a list loses which row it belongs to
 * the moment it opens, and these lists are long. The confirm replaces the
 * button in place, where the row it will remove is still visible.
 *
 * The action is passed in already bound to its id. This component never
 * sees an id, so it cannot delete the wrong thing.
 */
export function ConfirmDelete({
  action,
  label = "Delete",
  confirmLabel = "Yes, delete",
  question = "Delete this?",
  disabled = false,
  disabledReason,
}: {
  action: () => Promise<unknown>;
  label?: string;
  confirmLabel?: string;
  question?: string;
  /** When removal is not allowed yet — see `disabledReason`. */
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (disabled) {
    return (
      <span className="text-xs text-ink-faint" title={disabledReason}>
        {disabledReason ?? label}
      </span>
    );
  }

  if (!confirming) {
    return (
      <span className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="text-sm text-danger underline underline-offset-4"
        >
          {label}
        </button>
        {error && <span className="text-xs text-danger">{error}</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="text-ink">{question}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            try {
              const result = (await action()) as { error?: string } | void;
              if (result && typeof result === "object" && result.error) {
                setError(result.error);
                setConfirming(false);
                return;
              }
              setConfirming(false);
            } catch {
              setError("That could not be removed.");
              setConfirming(false);
            }
          });
        }}
        className="text-danger underline underline-offset-4 disabled:opacity-50"
      >
        {pending ? "Removing…" : confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-ink-muted underline underline-offset-4"
      >
        Cancel
      </button>
    </span>
  );
}
