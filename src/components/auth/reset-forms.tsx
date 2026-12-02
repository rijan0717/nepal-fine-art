"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  requestPasswordResetAction,
  resetPasswordAction,
  type ResetState,
} from "@/lib/auth/reset";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";

/** Step one: ask for the link. */
export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<ResetState, FormData>(
    requestPasswordResetAction,
    {},
  );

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
    <form action={action} className="space-y-6">
      <FormError message={state.error} />
      <input type="hidden" name="locale" value={locale} />

      <Field label={t("email")} htmlFor="reset-email" errors={state.fieldErrors?.email}>
        <input
          id="reset-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={inputClass}
          {...fieldAria("reset-email", Boolean(state.fieldErrors?.email))}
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
  const err = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={action} className="space-y-6">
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
        />
      </Field>

      <Field label={t("confirmPassword")} htmlFor="confirm" errors={err("confirm")}>
        <PasswordInput
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          hasError={Boolean(err("confirm"))}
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
