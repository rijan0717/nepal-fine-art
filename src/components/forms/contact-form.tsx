"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import {
  submitInquiryAction,
  type InquiryState,
} from "@/lib/inquiries/actions";
import { Field, FormError, inputClass } from "@/components/ui/field";

/**
 * General contact and commission brief.
 *
 * Both write to the same Inquiry table, distinguished by `type`, so the
 * gallery works a single inbox rather than checking several places
 * (proposal section 5.5).
 */
export function ContactForm({ variant }: { variant: "GENERAL" | "COMMISSION" }) {
  const t = useTranslations(variant === "COMMISSION" ? "commissions" : "contact");
  const c = useTranslations("contact");
  const [state, action, pending] = useActionState<InquiryState, FormData>(
    submitInquiryAction,
    {},
  );

  if (state.ok) {
    return (
      <p
        role="status"
        className="border-l-2 border-available bg-paper p-5 text-ink"
      >
        {t("sent")}
      </p>
    );
  }

  const f = state.fieldErrors;
  const isCommission = variant === "COMMISSION";

  return (
    <form action={action} className="space-y-5 max-w-lg">
      <input type="hidden" name="type" value={variant} />
      <FormError message={state.error} />

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Field label={c("name")} htmlFor="c-name" errors={f?.name}>
        <input
          id="c-name"
          name="name"
          required
          autoComplete="name"
          placeholder={c("namePlaceholder")}
          className={inputClass}
        />
      </Field>

      <Field label={c("email")} htmlFor="c-email" errors={f?.email}>
        <input
          id="c-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={c("emailPlaceholder")}
          className={inputClass}
        />
      </Field>

      <Field label={c("phone")} htmlFor="c-phone" errors={f?.phone}>
        <input
          id="c-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder={c("phonePlaceholder")}
          className={inputClass}
        />
      </Field>

      {isCommission && (
        <p className="text-sm text-ink-faint">
          {t("note")}
        </p>
      )}

      <Field
        label={isCommission ? t("subject") : c("message")}
        htmlFor="c-message"
        errors={f?.message}
      >
        {/* An example rather than a repeat of the label: it shows the kind
            of detail that gets a useful reply first time. */}
        <textarea
          id="c-message"
          name="message"
          rows={isCommission ? 6 : 5}
          required
          placeholder={
            isCommission ? t("subjectPlaceholder") : c("messagePlaceholder")
          }
          className={inputClass}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-7 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending ? "…" : isCommission ? t("send") : c("send")}
      </button>
    </form>
  );
}
