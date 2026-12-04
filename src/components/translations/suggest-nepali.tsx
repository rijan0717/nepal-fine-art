"use client";

import { useActionState, useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  suggestTranslationAction,
  type SuggestionState,
} from "@/lib/translations/actions";
import { Field, FormError, inputClass } from "@/components/ui/field";

/**
 * "Suggest Nepali" (proposal section 7).
 *
 * Shown under text that a Nepali reader is being given in English because
 * the Nepali is missing. The gallery's Nepali copy is written by a small
 * number of people and reviewed by the artist; this is how a reader who
 * knows the right word can offer it without any of that changing.
 *
 * Collapsed by default. The point of the page is the painting, and a
 * permanently open form under every caption would be a running apology for
 * the translation being incomplete.
 *
 * Nothing here writes to the catalogue. The suggestion goes to a queue a
 * translator works through — see lib/translations/actions.ts.
 */
export function SuggestNepali({
  kind,
  entityId,
  field,
  sourceText,
}: {
  kind: string;
  entityId: string;
  field: string;
  /** What the reader was actually shown, sent along so a reviewer can tell
   *  whether the suggestion still matches the English. */
  sourceText: string;
}) {
  const t = useTranslations("suggest");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<SuggestionState, FormData>(
    suggestTranslationAction,
    {},
  );
  const panelId = useId();

  if (state.ok) {
    return (
      <p
        role="status"
        className="mt-3 border-l-2 border-accent bg-paper-deep px-4 py-3 text-sm text-ink-muted"
      >
        {t("thanks")}
      </p>
    );
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="text-xs text-ink-faint hover:text-ink transition-colors underline underline-offset-4"
      >
        {t("open")}
      </button>

      {open && (
        <form
          id={panelId}
          action={formAction}
          className="mt-3 border border-line bg-paper p-4 space-y-4 max-w-md"
        >
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="entityId" value={entityId} />
          <input type="hidden" name="field" value={field} />
          <input type="hidden" name="sourceText" value={sourceText} />

          {/* Honeypot. Hidden from people, filled by bots. */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />

          <FormError message={state.error} />

          <p className="text-xs text-ink-faint">{t("lead")}</p>

          <Field
            label={t("yourNepali")}
            htmlFor={`${panelId}-text`}
            errors={state.fieldErrors?.suggestion}
          >
            <textarea
              id={`${panelId}-text`}
              name="suggestion"
              lang="ne-NP"
              rows={4}
              required
              className={inputClass}
            />
          </Field>

          <Field
            label={t("yourName")}
            htmlFor={`${panelId}-name`}
            hint={t("optional")}
            errors={state.fieldErrors?.name}
          >
            <input
              id={`${panelId}-name`}
              name="name"
              autoComplete="name"
              className={inputClass}
            />
          </Field>

          <button
            type="submit"
            disabled={pending}
            className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors disabled:opacity-60"
          >
            {pending ? t("sending") : t("send")}
          </button>
        </form>
      )}
    </div>
  );
}
