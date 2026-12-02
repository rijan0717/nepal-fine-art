"use client";

import { useActionState } from "react";
import type { AuthState } from "@/lib/auth/actions";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";

type Mode = "login" | "register";

/**
 * One component for both sign in and sign up. The two forms differ only by a
 * name field and the labels, and keeping them together means the error
 * handling and the accessible wiring cannot drift apart between them.
 */
export function CredentialsForm({
  mode,
  action,
}: {
  mode: Mode;
  action: (state: AuthState, formData: FormData) => Promise<AuthState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = (name: string) => state.fieldErrors?.[name];

  const isRegister = mode === "register";

  return (
    <form action={formAction} className="space-y-6">
      <FormError message={state.error} />

      {isRegister && (
        <Field label="Your name" htmlFor="name" errors={err("name")}>
          <input
            id="name"
            name="name"
            autoComplete="name"
            required
            className={inputClass}
            {...fieldAria("name", Boolean(err("name")))}
          />
        </Field>
      )}

      <Field label="Email" htmlFor="email" errors={err("email")}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={inputClass}
          {...fieldAria("email", Boolean(err("email")))}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        errors={err("password")}
        hint={isRegister ? "At least 10 characters." : undefined}
      >
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
          className={inputClass}
          {...fieldAria("password", Boolean(err("password")), isRegister)}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending
          ? isRegister
            ? "Creating account…"
            : "Signing in…"
          : isRegister
            ? "Create account"
            : "Sign in"}
      </button>
    </form>
  );
}
