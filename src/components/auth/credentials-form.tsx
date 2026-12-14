"use client";

import { useActionState, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AuthState } from "@/lib/auth/actions";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthDivider, GoogleButton } from "./google-button";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import {
  email,
  minLength,
  required,
  useFieldErrors,
} from "@/lib/forms/validation";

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
  const forms = useTranslations("forms");
  const [state, formAction, pending] = useActionState(action, {});

  const isRegister = mode === "register";

  /*
    The browser's checks, which are the server's checks.

    Registration is where the length rule earns its keep: finding out a
    password is too short only after the round trip means typing it
    again, and the browser knows the answer immediately. Sign-in asks
    only that the two fields are filled, because judging an existing
    password against today's rules would lock out an account made under
    yesterday's.
  */
  const v = useFieldErrors(
    {
      ...(isRegister
        ? {
            name: [
              required(forms("nameRequired")),
              minLength(2, forms("nameShort")),
            ],
          }
        : {}),
      email: [required(forms("emailRequired")), email(forms("emailFormat"))],
      password: isRegister
        ? [
            required(forms("passwordRequired")),
            minLength(10, forms("passwordShort")),
          ]
        : [required(forms("passwordRequired"))],
    },
    { name: "name", email: "email", password: "password" },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  /** The browser's finding, or the server's where it has not spoken. */
  const err = (name: string) => v.errors[name] ?? state.fieldErrors?.[name];

  return (
    <div className="space-y-6">
      <FormError message={notice ?? state.error} />

      {googleEnabled && (
        <>
          <GoogleButton label={t("continueWithGoogle")} />
          <AuthDivider label={t("or")} />
        </>
      )}

      <form
        ref={formRef}
        action={formAction}
        /* The submission is driven here rather than left to React.
        
           React resets an uncontrolled form once its action finishes,
           including when the action returns an error — so a message
           about one field used to arrive with every other field
           emptied behind it. Preventing the default stops the reset;
           the action is then dispatched by hand, and only when there
           is something worth sending. The `action` above stays as
           the path for a browser with no JavaScript, where this
           handler never runs. */
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          if (!v.passes(data)) return;

          // Kept, in case the server refuses what the browser allowed.
          remember(data);
          formAction(data);
        }}
        className="space-y-6"
        noValidate
      >
        {next && <input type="hidden" name="next" value={next} />}
        {isRegister && (
          <Field label={t("name")} htmlFor="name" errors={err("name")}>
            <input
              id="name"
              name="name"
              autoComplete="name"
              required
              onBlur={(e) => v.handleBlur("name", e.target.value)}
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
            onBlur={(e) => v.handleBlur("email", e.target.value)}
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
            onBlur={(e) => v.handleBlur("password", e.target.value)}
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
