"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AuthState } from "@/lib/auth/actions";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthDivider, GoogleButton } from "./google-button";

type Mode = "login" | "register";

/**
 * One component for both sign in and sign up. The two forms differ only by a
 * name field and the labels, and keeping them together means the error
 * handling and the accessible wiring cannot drift apart between them.
 */
export function CredentialsForm({
  mode,
  action,
  googleEnabled = false,
  notice,
  next,
}: {
  mode: Mode;
  action: (state: AuthState, formData: FormData) => Promise<AuthState>;
  /** False when the deployment has no Google credentials, in which case the
   *  button is hidden rather than offered and then failing. */
  googleEnabled?: boolean;
  /** A message from a redirect, e.g. a cancelled or failed Google sign-in. */
  notice?: string;
  /** Where to send the visitor afterwards, as a key from lib/auth/redirects.
   *  Carried in the form because a server action cannot see the query
   *  string of the page it was submitted from. */
  next?: string;
}) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(action, {});
  const err = (name: string) => state.fieldErrors?.[name];

  const isRegister = mode === "register";

  return (
    <div className="space-y-6">
      <FormError message={notice ?? state.error} />

      {googleEnabled && (
        <>
          <GoogleButton label={t("continueWithGoogle")} />
          <AuthDivider label={t("or")} />
        </>
      )}

      <form action={formAction} className="space-y-6">
        {next && <input type="hidden" name="next" value={next} />}
        {isRegister && (
          <Field label={t("name")} htmlFor="name" errors={err("name")}>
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

        <Field label={t("email")} htmlFor="email" errors={err("email")}>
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
          label={t("password")}
          htmlFor="password"
          errors={err("password")}
          hint={isRegister ? t("passwordHint") : undefined}
        >
          <PasswordInput
            id="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            hasError={Boolean(err("password"))}
            hasHint={isRegister}
          />
        </Field>

        {!isRegister && (
          <div className="-mt-2 flex items-center justify-between gap-4">
            <label
              htmlFor="rememberMe"
              className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-muted select-none hover:text-ink"
            >
              <input
                id="rememberMe"
                name="rememberMe"
                type="checkbox"
                className="h-4 w-4 rounded border-line-strong accent-[#0a0a0a]"
              />
              <span>{t("rememberMe")}</span>
            </label>

            <Link
              href="/forgot-password"
              className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
            >
              {t("forgotPassword")}
            </Link>
          </div>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {pending
            ? isRegister
              ? t("creating")
              : t("signingIn")
            : isRegister
              ? t("createAccount")
              : t("signIn")}
        </button>
      </form>

      <p className="text-sm text-ink-muted">
        {isRegister ? t("haveAccount") : t("noAccount")}{" "}
        <Link
          href={isRegister ? "/login" : "/register"}
          className="text-ink underline underline-offset-4"
        >
          {isRegister ? t("signIn") : t("createAccount")}
        </Link>
      </p>
    </div>
  );
}
