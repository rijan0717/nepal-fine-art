import type { ReactNode } from "react";

/**
 * Shared form primitives.
 *
 * Centralised so that the error wiring — `role="alert"`, `aria-describedby`,
 * `aria-invalid` — is correct once rather than re-derived in every form.
 * Accessible validation messaging is the detail most often dropped when forms
 * are written one at a time.
 */

export const inputClass =
  "w-full border border-line bg-paper px-3 py-2 text-sm text-ink focus-visible:border-accent aria-[invalid=true]:border-danger";

export const labelClass =
  "block text-xs uppercase tracking-wider text-ink-faint mb-1.5";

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
