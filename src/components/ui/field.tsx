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
  "w-full border border-line bg-paper px-3 py-2.5 text-base text-ink focus-visible:border-accent aria-[invalid=true]:border-danger";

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
