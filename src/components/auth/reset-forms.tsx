"use client";

import { useActionState, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  requestPasswordResetAction,
  resetPasswordAction,
  type ResetState,
} from "@/lib/auth/reset";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import {
  email,
  minLength,
  required,
  useFieldErrors,
  type Rule,
} from "@/lib/forms/validation";

/** Step one: ask for the link. */
export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<ResetState, FormData>(
    requestPasswordResetAction,
    {},
  );

  const forms = useTranslations("forms");
  const v = useFieldErrors(
    { email: [required(forms("emailRequired")), email(forms("emailFormat"))] },
    { email: "reset-email" },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  // The same confirmation whether or not the address has an account — see the
  // comment in lib/auth/reset.ts about not leaking which emails are
  // registered.
  if (state.ok) {
    return (
      <p role="status" className="border-l-2 border-available bg-paper p-5 text-ink">
        {t("forgotSent")}
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      action={action}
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
        action(data);
      }}
      className="space-y-6"
      noValidate
    >
      <FormError message={state.error} />
      <input type="hidden" name="locale" value={locale} />

      <Field
        label={t("email")}
        htmlFor="reset-email"
        errors={v.errors.email ?? state.fieldErrors?.email}
      >
        <input
          id="reset-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          onBlur={(e) => v.handleBlur("email", e.target.value)}
          className={inputClass}
          {...fieldAria(
            "reset-email",
            Boolean(v.errors.email ?? state.fieldErrors?.email),
          )}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending ? t("forgotSending") : t("forgotSend")}
      </button>
    </form>
  );
}

/** Step two: set the new password. */
export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState<ResetState, FormData>(
    resetPasswordAction,
    {},
  );
  const forms = useTranslations("forms");

  /*
    The two boxes have to agree, and the second one is the only field on
    the site whose rule depends on another. It is read from the form at
    check time rather than mirrored into state: a copy of a password in
    a second place is a copy to keep in step and a copy to leak.
  */
  const matchesPassword: Rule = (value) => {
    const first =
      (document.getElementById("password") as HTMLInputElement | null)
        ?.value ?? "";
    return value === first ? null : forms("passwordMatch");
  };

  const v = useFieldErrors(
    {
      password: [
        required(forms("passwordRequired")),
        minLength(10, forms("passwordShort")),
      ],
      confirm: [required(forms("passwordRequired")), matchesPassword],
    },
    { password: "password", confirm: "confirm" },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  const err = (name: string) => v.errors[name] ?? state.fieldErrors?.[name];

  return (
    <form
      ref={formRef}
      action={action}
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
        action(data);
      }}
      className="space-y-6"
      noValidate
    >
      <FormError message={state.error} />
      <input type="hidden" name="token" value={token} />

      <Field
        label={t("newPassword")}
        htmlFor="password"
        errors={err("password")}
        hint={t("passwordHint")}
      >
        <PasswordInput
          id="password"
          autoComplete="new-password"
          hasError={Boolean(err("password"))}
          hasHint
          onBlur={(e) => v.handleBlur("password", e.target.value)}
        />
      </Field>

      <Field label={t("confirmPassword")} htmlFor="confirm" errors={err("confirm")}>
        <PasswordInput
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          hasError={Boolean(err("confirm"))}
          onBlur={(e) => v.handleBlur("confirm", e.target.value)}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending ? t("resetSaving") : t("resetSubmit")}
      </button>
    </form>
  );
}
