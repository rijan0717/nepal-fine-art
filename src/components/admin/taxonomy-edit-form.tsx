"use client";

import { useActionState } from "react";
import {
  updateTaxonomyAction,
  type TaxonomyActionState,
  type TaxonomyKind,
} from "@/lib/admin/taxonomy-actions";

const labelClass =
  "block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5";
const fieldClass =
  "w-full border border-line bg-paper px-3 py-2 text-base text-ink focus-visible:border-accent";

export type TaxonomyEditValues = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  slugEn: string;
  slugNe: string;
  descriptionEn: string | null;
  descriptionNe: string | null;
  position?: number;
  coverImageUrl?: string | null;
  province?: string | null;
  district?: string | null;
};

/**
 * Editing one category, theme or place in place.
 *
 * Create already existed, and so did delete; this is the missing letter
 * in the CRUD. It posts to `updateTaxonomyAction`, which decides what
 * to validate from the `kind` carried in the hidden field.
 *
 * THE SLUG FIELDS ARE DELIBERATELY EMPTY, with the current slug shown
 * as the placeholder. A slug is a public URL: filling the field in
 * invites an editor to "tidy" it while renaming, and every link and
 * search result pointing at the old one breaks silently. Empty means
 * keep; typing means you meant it.
 */
export function TaxonomyEditForm({
  kind,
  values,
  onDone,
}: {
  kind: TaxonomyKind;
  values: TaxonomyEditValues;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState<
    TaxonomyActionState,
    FormData
  >(updateTaxonomyAction, {});

  const isPlace = kind === "place";

  return (
    /* `@container` because this form is rendered inside a table cell whose
       width has nothing to do with the width of the window. Paired against
       viewport breakpoints the English and Nepali columns were laid out
       side by side in a cell too narrow to hold them, pushing the Nepali
       half out of sight behind the table's horizontal scroll. */
    <form
      action={formAction}
      className="@container space-y-4 p-4 bg-paper-sunk"
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={values.id} />

      <div className="grid gap-4 @lg:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor={`ne-name-${values.id}`}>
            Name (English)
          </label>
          <input
            id={`ne-name-${values.id}`}
            name="nameEn"
            defaultValue={values.nameEn}
            required
            maxLength={120}
            className={fieldClass}
          />
          {state.fieldErrors?.nameEn && (
            <p className="mt-1 text-xs text-danger">
              {state.fieldErrors.nameEn[0]}
            </p>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor={`nn-name-${values.id}`}>
            Name (Nepali)
          </label>
          <input
            id={`nn-name-${values.id}`}
            name="nameNe"
            defaultValue={values.nameNe ?? ""}
            maxLength={200}
            lang="ne"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="grid gap-4 @lg:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor={`se-${values.id}`}>
            Slug (English)
          </label>
          <input
            id={`se-${values.id}`}
            name="slugEn"
            placeholder={values.slugEn}
            maxLength={200}
            className={`${fieldClass} font-mono text-sm`}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor={`sn-${values.id}`}>
            Slug (Nepali)
          </label>
          <input
            id={`sn-${values.id}`}
            name="slugNe"
            placeholder={values.slugNe}
            maxLength={200}
            className={`${fieldClass} font-mono text-sm`}
          />
        </div>
      </div>

      <p className="text-xs text-ink-faint">
        Leave the slugs blank to keep the current URLs. Changing one breaks
        existing links to that page.
      </p>

      <div className="grid gap-4 @lg:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor={`de-${values.id}`}>
            Description (English)
          </label>
          <textarea
            id={`de-${values.id}`}
            name="descriptionEn"
            defaultValue={values.descriptionEn ?? ""}
            rows={3}
            maxLength={2000}
            className={fieldClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor={`dn-${values.id}`}>
            Description (Nepali)
          </label>
          <textarea
            id={`dn-${values.id}`}
            name="descriptionNe"
            defaultValue={values.descriptionNe ?? ""}
            rows={3}
            maxLength={2000}
            lang="ne"
            className={fieldClass}
          />
        </div>
      </div>

      {isPlace ? (
        <div className="grid gap-4 @lg:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor={`pr-${values.id}`}>
              Province
            </label>
            <input
              id={`pr-${values.id}`}
              name="province"
              defaultValue={values.province ?? ""}
              maxLength={200}
              className={fieldClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor={`di-${values.id}`}>
              District
            </label>
            <input
              id={`di-${values.id}`}
              name="district"
              defaultValue={values.district ?? ""}
              maxLength={200}
              className={fieldClass}
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-4 @lg:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor={`ci-${values.id}`}>
              Cover image URL
            </label>
            <input
              id={`ci-${values.id}`}
              name="coverImageUrl"
              defaultValue={values.coverImageUrl ?? ""}
              maxLength={500}
              className={fieldClass}
            />
          </div>
          <div className="w-28">
            <label className={labelClass} htmlFor={`po-${values.id}`}>
              Order
            </label>
            <input
              id={`po-${values.id}`}
              name="position"
              type="number"
              min={0}
              max={9999}
              defaultValue={values.position ?? 0}
              className={fieldClass}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button
          type="submit"
          disabled={pending}
          className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors"
        >
          Close
        </button>

        {state.ok && (
          <p role="status" className="text-sm text-available">
            {state.ok}
          </p>
        )}
        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
