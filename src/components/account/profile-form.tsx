"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { localeNames, locales } from "@/i18n/routing";
import {
  updateProfileAction,
  type AccountState,
} from "@/lib/account/actions";
import {
  Field,
  FormError,
  fieldAria,
  inputClass,
  labelClass,
} from "@/components/ui/field";

/**
 * Name, language and marketing consent.
 *
 * The email address is shown but not editable: changing it without proving
 * control of the new address is an account takeover in one step, and the
 * verification email that would prove it has no transport configured yet.
 * The field is disabled rather than hidden, because "what address is this
 * account under" is a question people come here to answer.
 */
export function ProfileForm({
  name,
  email,
  preferredLocale,
  marketingConsent,
}: {
  name: string;
  email: string;
  preferredLocale: string;
  marketingConsent: boolean;
}) {
  const t = useTranslations("account");
  const [state, formAction, pending] = useActionState<AccountState, FormData>(
    updateProfileAction,
    {},
  );
  const err = (field: string) => state.fieldErrors?.[field];

  return (
    <form action={formAction} className="space-y-6 max-w-md">
      <FormError message={state.error} />

      {state.ok === "saved" && (
        <p role="status" className="border-l-2 border-accent bg-paper px-4 py-3 text-sm text-ink-muted">
          {t("saved")}
        </p>
      )}

      <Field label={t("name")} htmlFor="ac-name" errors={err("name")}>
        <input
          id="ac-name"
          name="name"
          defaultValue={name}
          autoComplete="name"
          required
          className={inputClass}
          {...fieldAria("ac-name", Boolean(err("name")))}
        />
      </Field>

      <Field label={t("email")} htmlFor="ac-email" hint={t("emailLocked")}>
        <input
          id="ac-email"
          value={email}
          type="email"
          readOnly
          disabled
          className={`${inputClass} opacity-60`}
          {...fieldAria("ac-email", false, true)}
        />
      </Field>

      <div>
        <label className={labelClass} htmlFor="ac-locale">
          {t("language")}
        </label>
        <select
          id="ac-locale"
          name="preferredLocale"
          defaultValue={preferredLocale}
          className={inputClass}
        >
          {locales.map((code) => (
            <option key={code} value={code}>
              {localeNames[code]}
            </option>
          ))}
        </select>
      </div>

      <label className="flex items-start gap-3 text-sm text-ink-muted">
        <input
          type="checkbox"
          name="marketingConsent"
          defaultChecked={marketingConsent}
          className="mt-1"
        />
        <span>{t("marketing")}</span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-60"
      >
        {pending ? t("saving") : t("save")}
      </button>
    </form>
  );
}
