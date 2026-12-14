import type { ReactNode } from "react";

/**
 * Shared form primitives.
 *
 * Centralised so that the error wiring — `role="alert"`, `aria-describedby`,
 * `aria-invalid` — is correct once rather than re-derived in every form.
 * Accessible validation messaging is the detail most often dropped when forms
 * are written one at a time.
 */

/**
 * 16px, and not a pixel less.
 *
 * iOS Safari zooms the page when a field smaller than 16px takes focus,
 * and it does not zoom back out — so a 14px input is the reason a
 * checkout looks broken on an iPhone halfway through. `text-base` is the
 * floor for anything typed into, whatever the surrounding scale.
 */
export const inputClass =
  "w-full min-h-11 border border-line bg-paper px-3 py-2.5 text-base text-ink focus-visible:border-accent aria-[invalid=true]:border-danger";

/**
 * A select is not a text box with a list attached.
 *
 * Left alone it is drawn by the platform: its own padding, its own line
 * box, its own arrow in its own corner. The same `py-2.5` that gives a
 * 46px input gives a different height again in every browser, which is
 * why a province sitting beside a street address looked a size out — and
 * on a phone the platform box came in under the 44px a thumb needs.
 *
 * So the native drawing is switched off, the height is stated rather than
 * inferred from padding, and the arrow is ours — see `SelectShell`, which
 * supplies it and the room on the right for it to sit in. Height, not
 * min-height: a select cannot wrap, so there is nothing to grow for.
 *
 * 46px is not a round number because it is not a choice: it is what
 * `inputClass` above comes to at this font size, measured, and the point
 * is that a select standing beside a text field is the same object. It
 * clears the 44px a thumb needs at every width.
 */
export const selectClass =
  "w-full h-[46px] appearance-none border border-line bg-paper pl-3 pr-10 text-base text-ink focus-visible:border-accent aria-[invalid=true]:border-danger disabled:opacity-50";

/**
 * The arrow, and the space it occupies.
 *
 * `pointer-events-none` so the chevron is part of the control rather than
 * a hole in it — clicking an arrow that swallows the click is the oldest
 * bug in custom selects.
 */
export function SelectShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 12 8"
        className="pointer-events-none absolute right-3 top-1/2 h-2 w-3 -translate-y-1/2 text-ink-muted"
      >
        <path
          d="M1 1.5 6 6.5 11 1.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/**
 * Small, capitalised and SEMI-BOLD.
 *
 * A 12px label in all caps at regular weight is the first thing to
 * vanish against paper, and tracking is what keeps capitals at that size
 * from setting as a single grey block.
 */
export const labelClass =
  "block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5";

export function Field({
  label,
  htmlFor,
  errors,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  errors?: string[];
  hint?: string;
  children: ReactNode;
}) {
  const hasError = Boolean(errors?.length);
  return (
    <div>
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${htmlFor}-hint`} className="mt-1 text-xs text-ink-faint">
          {hint}
        </p>
      )}
      {hasError && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="mt-1 text-xs text-danger"
        >
          {errors!.join(". ")}
        </p>
      )}
    </div>
  );
}

/** Builds the aria wiring for an input inside a Field. */
export function fieldAria(id: string, hasError?: boolean, hasHint?: boolean) {
  const described = [hasHint && `${id}-hint`, hasError && `${id}-error`]
    .filter(Boolean)
    .join(" ");
  return {
    "aria-invalid": hasError ? true : undefined,
    "aria-describedby": described || undefined,
  } as const;
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="border-l-2 border-danger bg-paper p-4">
      <p className="text-sm text-danger">{message}</p>
    </div>
  );
}
