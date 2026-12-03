"use client";

import { useState, useTransition } from "react";
import {
  deleteContentAction,
  toggleStatusAction,
  type ContentKind,
} from "@/lib/cms/actions";

/**
 * Publish, unpublish and delete, from the list.
 *
 * Deleting asks for confirmation inline rather than through `confirm()`.
 * A browser dialog blocks every subsequent event, and this is a delete
 * with no undo — it deserves a deliberate second click, not a modal that
 * people dismiss by reflex.
 */
export function StatusToggle({
  kind,
  id,
  published,
  canDelete,
}: {
  kind: ContentKind;
  id: string;
  published: boolean;
  canDelete: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center justify-end gap-3 text-xs">
      {error && (
        <span role="alert" className="text-danger">
          {error}
        </span>
      )}

      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await toggleStatusAction(kind, id);
            if (result.error) setError(result.error);
          })
        }
        className="text-ink-muted hover:text-ink underline underline-offset-4 disabled:opacity-50"
      >
        {published ? "Unpublish" : "Publish"}
      </button>

      {canDelete &&
        (confirming ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await deleteContentAction(kind, id);
                })
              }
              className="text-danger underline underline-offset-4 disabled:opacity-50"
            >
              Delete for good
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="text-ink-faint underline underline-offset-4"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="text-ink-faint hover:text-danger underline underline-offset-4"
          >
            Delete
          </button>
        ))}
    </div>
  );
}
