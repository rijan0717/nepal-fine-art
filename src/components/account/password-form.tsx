"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import {
  changePasswordAction,
  type AccountState,
} from "@/lib/account/actions";
import { Field, FormError } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";

/**
 * Change the password, or set the first one.
 *
 * An account created through Google has no password at all, so the current
 * password field is not shown for it — asking for a password that cannot
 * exist is the kind of dead end that makes people write to the gallery.
 */
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const t = useTranslations("account");
  const [state, formAction, pending] = useActionState<AccountState, FormData>(
    changePasswordAction,
    {},
  );
  const err = (field: string) => state.fieldErrors?.[field];

  return (
    <form action={formAction} className="space-y-6 max-w-md">
      <FormError message={state.error} />

      {state.ok === "password" && (
        <p role="status" className="border-l-2 border-accent bg-paper px-4 py-3 text-sm text-ink-muted">
          {t("passwordChanged")}
        </p>
      )}

      {!hasPassword && (
        <p className="text-sm text-ink-muted">{t("googleOnly")}</p>
      )}

      {hasPassword && (
        <Field
          label={t("currentPassword")}
          htmlFor="ac-current"
          errors={err("current")}
        >
          <PasswordInput
            id="ac-current"
            name="current"
            autoComplete="current-password"
            hasError={Boolean(err("current"))}
          />
        </Field>
      )}

      <Field
        label={t("newPassword")}
        htmlFor="ac-next"
        hint={t("passwordHint")}
        errors={err("next")}
      >
        <PasswordInput
          id="ac-next"
          name="next"
          autoComplete="new-password"
          hasError={Boolean(err("next"))}
          hasHint
        />
      </Field>

      <Field
        label={t("confirmPassword")}
        htmlFor="ac-confirm"
        errors={err("confirm")}
      >
        <PasswordInput
          id="ac-confirm"
          name="confirm"
          autoComplete="new-password"
          hasError={Boolean(err("confirm"))}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-60"
      >
        {pending
          ? t("saving")
          : hasPassword
            ? t("changePassword")
            : t("setPassword")}
      </button>
    </form>
  );
}
