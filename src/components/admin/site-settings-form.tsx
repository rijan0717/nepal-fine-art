"use client";

import { useActionState } from "react";
import {
  saveSiteSettingsAction,
  type SettingsActionState,
} from "@/lib/settings/actions";
import { SITE_SETTING_FIELDS } from "@/lib/settings/site";
import { Field, FormError, inputClass } from "@/components/ui/field";

/**
 * The gallery's own details.
 *
 * One form, saved in one go, rather than a row of inline editors: these are
 * four facts about one business and they are usually corrected together —
 * a move changes the address and the viewing hours at once.
 *
 * Every field shows what the page will fall back to if it is left blank, so
 * clearing one is an informed choice rather than a guess about what appears
 * instead.
 */
export function SiteSettingsForm({
  values,
  fallbacks,
}: {
  values: Record<string, string>;
  /** What the message catalogue renders when a field is unset. */
  fallbacks: Record<string, string>;
}) {
  const [state, action, saving] = useActionState<SettingsActionState, FormData>(
    saveSiteSettingsAction,
    {},
  );

  return (
    <form action={action} className="space-y-6 max-w-2xl">
      <FormError message={state.error} />
      {state.ok && (
        <p
          role="status"
          className="border-l-2 border-available bg-paper p-4 text-sm text-ink"
        >
          {state.ok}
        </p>
      )}

      {SITE_SETTING_FIELDS.map((field) => (
        <div key={field.key} className="space-y-3">
          <Field
            label={field.label}
            htmlFor={field.key}
            hint={field.hint}
            errors={state.fieldErrors?.[field.key]}
          >
            <input
              id={field.key}
              name={field.key}
              type={field.type}
              defaultValue={values[field.key] ?? ""}
              placeholder={fallbacks[field.key] ?? ""}
              className={inputClass}
            />
          </Field>

          {field.translatable && (
            <Field
              label={`${field.label} (Nepali)`}
              htmlFor={`${field.key}Ne`}
              hint="Left blank, the English is shown on the Nepali site."
              errors={state.fieldErrors?.[`${field.key}Ne`]}
            >
              <input
                id={`${field.key}Ne`}
                name={`${field.key}Ne`}
                type="text"
                lang="ne-NP"
                defaultValue={values[`${field.key}Ne`] ?? ""}
                placeholder={fallbacks[`${field.key}Ne`] ?? ""}
                className={inputClass}
              />
            </Field>
          )}
        </div>
      ))}

      <p className="text-sm text-ink-muted">
        Clearing a field returns it to the built-in wording shown in grey.
      </p>

      <button
        type="submit"
        disabled={saving}
        className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
