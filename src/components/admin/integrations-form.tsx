"use client";

import { useActionState } from "react";
import {
  clearIntegrationAction,
  saveIntegrationAction,
  type IntegrationActionState,
} from "@/lib/integrations/actions";
import type { IntegrationGroup } from "@/lib/integrations/catalogue";
import type { GroupState } from "@/lib/integrations/queries";
import { Field, FormError, inputClass } from "@/components/ui/field";

/**
 * One group of keys — email, or Google — with its own Save.
 *
 * The screen's whole behaviour is in one rule: a BLANK BOX LEAVES THE KEY
 * ALONE. A secret can never be shown again once saved, so every secret box
 * loads empty; if empty meant "clear", correcting the From address would
 * silently delete the API key. Removing is a separate button that says so.
 */
export function IntegrationGroupForm({
  group,
  state,
  redirectUri,
}: {
  group: IntegrationGroup;
  state: GroupState;
  /** Shown for the Google group: the URI that must be registered. */
  redirectUri?: string;
}) {
  const [result, action, saving] = useActionState<
    IntegrationActionState,
    FormData
  >(saveIntegrationAction, {});

  return (
    <section className="border border-line bg-paper p-6">
      <div className="flex items-start justify-between gap-4 mb-1">
        <h2 className="text-xl text-ink">{group.title}</h2>
        <span
          className={`shrink-0 inline-flex items-center gap-2 text-xs ${
            state.live ? "text-available" : "text-ink-faint"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              state.live ? "bg-available" : "bg-line-strong"
            }`}
          />
          {state.live ? "Live" : "Not set up"}
        </span>
      </div>

      <p className="text-sm text-ink-muted mb-1">{group.blurb}</p>
      <p className="text-sm text-ink-faint mb-6">{group.effect}</p>

      {redirectUri && (
        <p className="text-xs text-ink-faint mb-6 break-all">
          Redirect URI to register, exactly as written:{" "}
          <code className="text-ink">{redirectUri}</code>
        </p>
      )}

      <form action={action} className="space-y-5">
        <input type="hidden" name="group" value={group.id} />
        <FormError message={result.error} />
        {result.ok && (
          <p
            role="status"
            className="border-l-2 border-available bg-white p-4 text-sm text-ink"
          >
            {result.ok}
          </p>
        )}

        {group.fields.map((field) => {
          const current = state.fields[field.key];
          return (
            <div key={field.key}>
              <Field
                label={field.label}
                htmlFor={field.key}
                hint={field.hint}
                errors={result.fieldErrors?.[field.key]}
              >
                <input
                  id={field.key}
                  name={field.key}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  // A secret is never put back into the box — there is
                  // nothing to put, and a masked default would be saved
                  // verbatim the moment somebody pressed Save.
                  defaultValue={field.secret ? "" : current?.display ?? ""}
                  placeholder={
                    current?.set && field.secret
                      ? `${current.display} — leave blank to keep`
                      : field.placeholder ?? ""
                  }
                  className={inputClass}
                />
              </Field>

              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-ink-faint">
                {current?.set ? (
                  <span>
                    Set
                    {current.source === "environment"
                      ? ` from the environment (${field.env}). Entering one here replaces it.`
                      : "."}
                  </span>
                ) : (
                  <span>Not set.</span>
                )}
                {current?.source === "database" && (
                  <RemoveButton fieldKey={field.key} label={field.label} />
                )}
              </p>
            </div>
          );
        })}

        <button
          type="submit"
          disabled={saving}
          className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {saving ? "Saving…" : `Save ${group.title.toLowerCase()}`}
        </button>

        <p className="text-xs text-ink-faint">
          A box left blank keeps whatever is already stored.
        </p>
      </form>
    </section>
  );
}

/**
 * Its own form, nested beside the save rather than inside it.
 *
 * Two forms cannot nest in HTML, so this posts through a separate action
 * and the markup keeps them siblings. Clearing is deliberately not a
 * checkbox in the save: deleting a credential should take an action of its
 * own, not ride along with an edit to something else.
 */
function RemoveButton({
  fieldKey,
  label,
}: {
  fieldKey: string;
  label: string;
}) {
  const [result, action, removing] = useActionState<
    IntegrationActionState,
    FormData
  >(clearIntegrationAction, {});

  return (
    <>
      <form action={action} className="inline">
        <input type="hidden" name="key" value={fieldKey} />
        <button
          type="submit"
          disabled={removing}
          className="text-danger underline underline-offset-4 hover:no-underline disabled:opacity-50"
        >
          {removing ? "Removing…" : `Remove ${label.toLowerCase()}`}
        </button>
      </form>
      {result.ok && (
        <span role="status" className="text-ink">
          {result.ok}
        </span>
      )}
      {result.error && (
        <span role="alert" className="text-danger">
          {result.error}
        </span>
      )}
    </>
  );
}
