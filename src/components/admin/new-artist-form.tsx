"use client";

import { useActionState, useRef } from "react";
import { createArtistAction, type ArtistActionState } from "@/lib/artist/actions";
import { Field, FormError, inputClass } from "@/components/ui/field";

/**
 * Adding an artist.
 *
 * Name only, with the biography left to the row editor. Someone adding a
 * painter to the roster usually has the name and little else to hand, and a
 * form that asks for a biography before it will accept one is a form people
 * fill with placeholder text.
 *
 * The new artist joins the END of the roster, so adding one never changes
 * which artist the home page is introducing.
 */
export function NewArtistForm() {
  const [state, action, pending] = useActionState<ArtistActionState, FormData>(
    createArtistAction,
    {},
  );
  const form = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={form}
      action={async (data) => {
        await action(data);
        form.current?.reset();
      }}
      className="border border-line bg-paper p-5 space-y-4"
    >
      <h2 className="text-sm uppercase tracking-wider text-ink-faint">
        Add an artist
      </h2>

      <FormError message={state.error} />
      {state.ok && (
        <p role="status" className="border-l-2 border-available bg-paper p-3 text-sm text-ink">
          {state.ok}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Field
          label="Name (English)"
          htmlFor="new-artist-nameEn"
          errors={state.fieldErrors?.nameEn}
        >
          <input
            id="new-artist-nameEn"
            name="nameEn"
            required
            className={inputClass}
          />
        </Field>
        <Field
          label="Name (Nepali)"
          htmlFor="new-artist-nameNe"
          hint="Optional. The English name is used in both languages until this is set."
          errors={state.fieldErrors?.nameNe}
        >
          <input
            id="new-artist-nameNe"
            name="nameNe"
            lang="ne-NP"
            className={inputClass}
          />
        </Field>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors disabled:opacity-50"
      >
        {pending ? "Adding…" : "Add artist"}
      </button>
    </form>
  );
}
