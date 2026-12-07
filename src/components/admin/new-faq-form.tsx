"use client";

import { useActionState, useEffect, useRef } from "react";
import { createFaqAction, type FaqState } from "@/lib/faq/actions";

const labelClass =
  "block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5";
const fieldClass =
  "w-full border border-line bg-paper px-3 py-2 text-base text-ink focus-visible:border-accent";

/**
 * Adding a question.
 *
 * A client component only so the form can clear itself and say what
 * happened — the editing rows on the same page are plain server-action
 * forms, because they have nothing to reset to. The validation that
 * counts is in the action either way.
 */
export function NewFaqForm() {
  const [state, action, pending] = useActionState<FaqState, FormData>(
    createFaqAction,
    {},
  );
  const form = useRef<HTMLFormElement>(null);

  // Empty the fields after a successful add, so the next question does
  // not start life as a copy of the last one.
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state.ok]);

  return (
    <form
      ref={form}
      action={action}
      className="border border-line bg-paper p-5 space-y-4"
    >
      <h2 className="text-lg text-ink">Add a question</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="new-qen">
            Question (English)
          </label>
          <input
            id="new-qen"
            name="questionEn"
            required
            maxLength={300}
            className={fieldClass}
          />
          {state.fieldErrors?.questionEn && (
            <p className="mt-1 text-xs text-danger">
              {state.fieldErrors.questionEn[0]}
            </p>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor="new-qne">
            Question (Nepali)
          </label>
          <input
            id="new-qne"
            name="questionNe"
            maxLength={300}
            lang="ne"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="new-aen">
            Answer (English)
          </label>
          <textarea
            id="new-aen"
            name="answerEn"
            required
            rows={4}
            maxLength={4000}
            className={fieldClass}
          />
          {state.fieldErrors?.answerEn && (
            <p className="mt-1 text-xs text-danger">
              {state.fieldErrors.answerEn[0]}
            </p>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor="new-ane">
            Answer (Nepali)
          </label>
          <textarea
            id="new-ane"
            name="answerNe"
            rows={4}
            maxLength={4000}
            lang="ne"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-24">
          <label className={labelClass} htmlFor="new-pos">
            Position
          </label>
          <input
            id="new-pos"
            name="position"
            type="number"
            min={0}
            max={999}
            defaultValue={0}
            className={fieldClass}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-ink pb-2">
          <input
            type="checkbox"
            name="published"
            defaultChecked
            className="h-4 w-4"
          />
          Published
        </label>

        <button
          type="submit"
          disabled={pending}
          className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors disabled:opacity-60"
        >
          {pending ? "Adding…" : "Add question"}
        </button>

        {state.ok && (
          <p role="status" className="text-sm text-available pb-2">
            Added.
          </p>
        )}
        {state.error && (
          <p role="alert" className="text-sm text-danger pb-2">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
