"use client";

import { useActionState } from "react";
import {
  createCommissionAction,
  updateCommissionAction,
  type CommissionFormState,
} from "@/lib/commissions/actions";
import {
  Field,
  FormError,
  SelectShell,
  fieldAria,
  inputClass,
  selectClass,
} from "@/components/ui/field";
import { COMMISSION_KINDS } from "@/lib/commissions/kinds";

/**
 * English labels for the admin's own select.
 *
 * The public pages read these from the message catalogue, in whichever
 * language the visitor is in. The admin is an internal tool and English
 * only (see PROGRESS.md), and loading a translation catalogue to label
 * six options in a form nobody sees in Nepali would be ceremony.
 */
const ADMIN_KIND_LABELS: Record<string, string> = {
  CANVAS_PAINTING: "Painting on canvas",
  WALL_PAINTING: "Wall painting",
  PORTRAIT: "Portrait",
  SKETCH: "Sketch or drawing",
  PAUBHA: "Paubha",
  OTHER: "Something else",
};

type Values = {
  titleEn?: string;
  titleNe?: string | null;
  slugEn?: string;
  slugNe?: string;
  summaryEn?: string | null;
  summaryNe?: string | null;
  briefEn?: string | null;
  briefNe?: string | null;
  processEn?: string | null;
  processNe?: string | null;
  kind?: string | null;
  mediumEn?: string | null;
  mediumNe?: string | null;
  clientCreditEn?: string | null;
  clientCreditNe?: string | null;
  widthCm?: number | null;
  heightCm?: number | null;
  year?: number | null;
  weeksTaken?: number | null;
  position?: number;
  published?: boolean;
};

/**
 * One commissioned work, in the admin.
 *
 * English and Nepali side by side for every translatable field, rather than
 * two tabs. A commission's story is written once, by the person who was
 * there, and having the English in view is what makes the Nepali get
 * written at all instead of being left for later.
 *
 * Photographs are managed separately, after the record exists — an upload
 * needs something to attach to.
 */
export function CommissionForm({
  id,
  values = {},
}: {
  /** Absent when creating. */
  id?: string;
  values?: Values;
}) {
  const action = id
    ? updateCommissionAction.bind(null, id)
    : createCommissionAction;

  const [state, formAction, pending] = useActionState<
    CommissionFormState,
    FormData
  >(action, {});

  const err = (field: string) => state.fieldErrors?.[field];

  return (
    <form action={formAction} className="space-y-8 max-w-4xl">
      <FormError message={state.error} />

      {state.ok === "saved" && (
        <p
          role="status"
          className="border-l-2 border-accent bg-paper px-4 py-3 text-sm text-ink-muted"
        >
          Saved.
        </p>
      )}

      <Pair
        label="Title"
        name="title"
        required
        en={values.titleEn ?? ""}
        ne={values.titleNe ?? ""}
        errors={err("titleEn")}
      />

      <Pair
        label="Summary"
        name="summary"
        multiline
        rows={3}
        en={values.summaryEn ?? ""}
        ne={values.summaryNe ?? ""}
        hint="One or two lines, shown on the portfolio card."
      />

      <Pair
        label="What was asked for"
        name="brief"
        multiline
        rows={6}
        en={values.briefEn ?? ""}
        ne={values.briefNe ?? ""}
        hint="Who asked, what for, and what they wanted from it."
      />

      <Pair
        label="How it was made"
        name="process"
        multiline
        rows={6}
        en={values.processEn ?? ""}
        ne={values.processNe ?? ""}
        hint="The decisions, the materials, what changed along the way."
      />

      {/*
        The kind, before the medium and before the measurements.

        It is the first thing the portfolio filters on, so it is the first
        thing an editor should be asked for — and the admin is English
        only by design, so these read as the plain English words rather
        than through the message catalogue the public page uses.
      */}
      <Field
        label="Kind of work"
        htmlFor="cw-kind"
        hint="What a client would call it. Decides which filter the piece appears under on /commissions."
      >
        <SelectShell>
          <select
            id="cw-kind"
            name="kind"
            defaultValue={values.kind ?? "OTHER"}
            className={selectClass}
          >
            {COMMISSION_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {ADMIN_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </SelectShell>
      </Field>

      <Pair
        label="Medium"
        name="medium"
        en={values.mediumEn ?? ""}
        ne={values.mediumNe ?? ""}
      />

      <Pair
        label="Client credit"
        name="clientCredit"
        en={values.clientCreditEn ?? ""}
        ne={values.clientCreditNe ?? ""}
        hint="How the owner is described, e.g. “for a private collection in Pokhara”. Leave empty unless they agreed to be named."
      />

      <div className="grid gap-5 sm:grid-cols-4">
        <Field label="Width (cm)" htmlFor="cw-widthCm">
          <input
            id="cw-widthCm"
            name="widthCm"
            type="number"
            min={0}
            defaultValue={values.widthCm ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Height (cm)" htmlFor="cw-heightCm">
          <input
            id="cw-heightCm"
            name="heightCm"
            type="number"
            min={0}
            defaultValue={values.heightCm ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Year" htmlFor="cw-year">
          <input
            id="cw-year"
            name="year"
            type="number"
            min={0}
            defaultValue={values.year ?? ""}
            className={inputClass}
          />
        </Field>
        <Field
          label="Weeks taken"
          htmlFor="cw-weeksTaken"
          hint="The question every client asks."
        >
          <input
            id="cw-weeksTaken"
            name="weeksTaken"
            type="number"
            min={0}
            defaultValue={values.weeksTaken ?? ""}
            className={inputClass}
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field
          label="Slug (English)"
          htmlFor="cw-slugEn"
          hint="Leave empty to generate it from the title."
        >
          <input
            id="cw-slugEn"
            name="slugEn"
            defaultValue={values.slugEn ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Slug (Nepali)" htmlFor="cw-slugNe">
          <input
            id="cw-slugNe"
            name="slugNe"
            defaultValue={values.slugNe ?? ""}
            className={inputClass}
          />
        </Field>
        <Field
          label="Order"
          htmlFor="cw-position"
          hint="Lower comes first in the portfolio."
        >
          <input
            id="cw-position"
            name="position"
            type="number"
            min={0}
            defaultValue={values.position ?? 0}
            className={inputClass}
          />
        </Field>
      </div>

      <label className="flex items-start gap-3 text-sm text-ink-muted">
        <input
          type="checkbox"
          name="published"
          defaultChecked={values.published}
          className="mt-1"
        />
        <span>
          Published
          <span className="block text-xs text-ink-faint">
            The publish date is set once and kept, so fixing a typo does not
            move the piece to the top of the portfolio.
          </span>
        </span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-60"
      >
        {pending ? "Saving…" : id ? "Save" : "Create"}
      </button>
    </form>
  );
}

/** One translatable field, both languages, side by side. */
function Pair({
  label,
  name,
  en,
  ne,
  hint,
  errors,
  required = false,
  multiline = false,
  rows = 3,
}: {
  label: string;
  name: string;
  en: string;
  ne: string;
  hint?: string;
  errors?: string[];
  required?: boolean;
  multiline?: boolean;
  rows?: number;
}) {
  const idEn = `cw-${name}En`;
  const idNe = `cw-${name}Ne`;

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Field
        label={`${label} — English`}
        htmlFor={idEn}
        hint={hint}
        errors={errors}
      >
        {multiline ? (
          <textarea
            id={idEn}
            name={`${name}En`}
            rows={rows}
            required={required}
            defaultValue={en}
            lang="en"
            className={inputClass}
            {...fieldAria(idEn, Boolean(errors?.length), Boolean(hint))}
          />
        ) : (
          <input
            id={idEn}
            name={`${name}En`}
            required={required}
            defaultValue={en}
            lang="en"
            className={inputClass}
            {...fieldAria(idEn, Boolean(errors?.length), Boolean(hint))}
          />
        )}
      </Field>

      <Field label={`${label} — नेपाली`} htmlFor={idNe}>
        {multiline ? (
          <textarea
            id={idNe}
            name={`${name}Ne`}
            rows={rows}
            defaultValue={ne}
            lang="ne-NP"
            className={inputClass}
          />
        ) : (
          <input
            id={idNe}
            name={`${name}Ne`}
            defaultValue={ne}
            lang="ne-NP"
            className={inputClass}
          />
        )}
      </Field>
    </div>
  );
}
