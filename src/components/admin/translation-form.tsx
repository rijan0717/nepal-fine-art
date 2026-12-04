"use client";

import { useActionState, useState, useTransition } from "react";
import {
  draftFieldAction,
  saveTranslationAction,
  type TranslationState,
} from "@/lib/translations/actions";
import {
  Field,
  FormError,
  fieldAria,
  inputClass,
} from "@/components/ui/field";
import type { TranslationRecord } from "@/lib/translations/queries";

/**
 * The side-by-side translation editor.
 *
 * English on the left, Nepali on the right, field by field. A translator
 * working from a separate tab loses their place on every save; having the
 * source beside the box is the whole ergonomics of this screen.
 *
 * The English is rendered as text, not as a disabled input. It is not
 * editable here under any circumstances — a translator may not change the
 * source everything else falls back to — and a greyed-out input invites the
 * attempt.
 *
 * Reader suggestions for a field appear under it with a button that fills
 * the box. Filling rather than saving is deliberate: the suggestion is a
 * draft from a stranger, and the translator stays the author.
 */
export function TranslationForm({
  record,
  machineEnabled = false,
}: {
  record: TranslationRecord;
  /** Whether a provider is configured. False hides the draft button
   *  entirely rather than offering one that always fails. */
  machineEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState<TranslationState, FormData>(
    saveTranslationAction,
    {},
  );

  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(record.fields.map((f) => [f.base, f.nepali])),
  );

  const [drafting, setDrafting] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [, startDraft] = useTransition();

  /**
   * Fills the box with a machine draft.
   *
   * Never saves it. The translator reads what came back, corrects it and
   * presses Save themselves — the review is the point, and a draft that
   * wrote itself into the record would quietly become the published text.
   */
  const draft = (base: string, source: string) => {
    setDraftError(null);
    setDrafting(base);
    startDraft(async () => {
      const result = await draftFieldAction(record.kind, base, source, "ne");
      if (result.ok) setValues((v) => ({ ...v, [base]: result.text }));
      else setDraftError(result.error);
      setDrafting(null);
    });
  };

  return (
    <form action={formAction} className="space-y-8">
      <input type="hidden" name="kind" value={record.kind} />
      <input type="hidden" name="id" value={record.id} />

      <FormError message={state.error} />

      {state.ok === "saved" && (
        <p
          role="status"
          className="border-l-2 border-accent bg-paper px-4 py-3 text-sm text-ink-muted"
        >
          Saved.
        </p>
      )}

      {draftError && (
        <p role="alert" className="border-l-2 border-danger bg-paper px-4 py-3 text-sm text-danger">
          {draftError}
        </p>
      )}

      {record.fields.map((field) => (
        <div
          key={field.base}
          className="grid gap-4 md:grid-cols-2 border-b border-line pb-8"
        >
          <div>
            <p className="text-xs uppercase tracking-wider text-ink-faint mb-1.5">
              {field.label} — English
            </p>
            {field.english ? (
              <p lang="en" className="text-sm text-ink-muted whitespace-pre-wrap">
                {field.english}
              </p>
            ) : (
              <p className="text-sm text-ink-faint italic">
                Empty — nothing to translate.
              </p>
            )}
          </div>

          <div>
            <Field
              label={`${field.label} — नेपाली`}
              htmlFor={`tr-${field.base}`}
              errors={state.fieldErrors?.[field.base]}
            >
              {field.multiline ? (
                <textarea
                  id={`tr-${field.base}`}
                  name={field.base}
                  lang="ne-NP"
                  rows={6}
                  value={values[field.base] ?? ""}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [field.base]: e.target.value }))
                  }
                  className={inputClass}
                  {...fieldAria(`tr-${field.base}`)}
                />
              ) : (
                <input
                  id={`tr-${field.base}`}
                  name={field.base}
                  lang="ne-NP"
                  value={values[field.base] ?? ""}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [field.base]: e.target.value }))
                  }
                  className={inputClass}
                  {...fieldAria(`tr-${field.base}`)}
                />
              )}
            </Field>

            {machineEnabled && field.english && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => draft(field.base, field.english)}
                  disabled={drafting === field.base}
                  className="text-xs text-ink-muted hover:text-ink transition-colors underline underline-offset-4 disabled:opacity-60"
                >
                  {drafting === field.base
                    ? "Drafting…"
                    : "Draft this in Nepali"}
                </button>
                <span className="ml-2 text-xs text-ink-faint">
                  A machine draft to correct, never a translation to publish.
                </span>
              </div>
            )}

            {field.suggestions.length > 0 && (
              <ul className="mt-3 space-y-2">
                {field.suggestions.map((suggestion) => (
                  <li
                    key={suggestion.id}
                    className="border border-line bg-paper-deep p-3"
                  >
                    <p lang="ne-NP" className="text-sm text-ink">
                      {suggestion.text}
                    </p>
                    <p className="mt-1 text-xs text-ink-faint">
                      Suggested by {suggestion.name ?? "a reader"}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setValues((v) => ({
                          ...v,
                          [field.base]: suggestion.text,
                        }))
                      }
                      className="mt-2 text-xs text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
                    >
                      Use this
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ))}

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save Nepali"}
      </button>
    </form>
  );
}
