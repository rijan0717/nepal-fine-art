"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import {
  submitInquiryAction,
  type InquiryState,
} from "@/lib/inquiries/actions";
import { Field, inputClass } from "@/components/ui/field";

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

  const confirmation = useRef<HTMLDivElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);

  // Move focus to whatever just appeared. Without this the page looks
  // unchanged to anyone not watching the top of the form — which
  // includes every screen-reader user and anyone who submitted from the
  // bottom of a long page on a phone.
  useEffect(() => {
    if (state.ok) confirmation.current?.focus();
    else if (state.error || state.fieldErrors) errorSummary.current?.focus();
  }, [state]);

  /**
   * Success replaces the form rather than sitting above it.
   *
   * A message above a still-filled form invites a second submission, and
   * the commonest support email a gallery gets is "did that go through?".
   * `role="status"` announces it politely; `tabIndex={-1}` with the ref
   * below moves focus to it, so a screen-reader user is told what
   * happened instead of being left on a submit button that has vanished.
   */
  if (state.ok) {
    return (
      <div
        ref={confirmation}
        tabIndex={-1}
        role="status"
        className="border-l-2 border-available bg-paper p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <p className="text-lg text-ink mb-1">{t("sent")}</p>
        <p className="text-sm text-ink-muted">{c("sentDetail")}</p>
      </div>
    );
  }

  const f = state.fieldErrors;
  const isCommission = variant === "COMMISSION";

  const fieldErrorCount = Object.keys(f ?? {}).length;

  return (
    <form action={action} className="space-y-5 max-w-lg mx-auto" noValidate>
      <input type="hidden" name="type" value={variant} />

      {/*
        One summary at the top, listing what needs fixing and linking to
        each field. Per-field messages alone leave someone who submitted
        from the bottom of a long form with no idea anything failed.

        `noValidate` above turns off the browser's own bubbles: they are
        unstyled, they vanish on blur and they stop at the first problem,
        where this reports everything at once and in the page's language.
      */}
      {(state.error || fieldErrorCount > 0) && (
        <div
          ref={errorSummary}
          tabIndex={-1}
          role="alert"
          className="border-l-2 border-danger bg-paper p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <p className="text-sm text-danger">
            {state.error ?? c("errorSummary")}
          </p>
          {fieldErrorCount > 0 && (
            <ul className="mt-2 space-y-1">
              {Object.entries(f ?? {}).map(([field, messages]) => (
                <li key={field}>
                  <a
                    href={`#c-${field === "message" ? "message" : field}`}
                    className="text-sm text-danger underline underline-offset-4"
                  >
                    {messages?.[0]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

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
        <>
          <p className="text-sm text-ink-faint">{t("note")}</p>

          <Field label={t("briefTitle")} htmlFor="c-briefSubject">
            <input
              id="c-briefSubject"
              name="briefSubject"
              maxLength={200}
              placeholder={t("briefTitlePlaceholder")}
              className={inputClass}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("sizeWidth")} htmlFor="c-widthCm">
              <input
                id="c-widthCm"
                name="widthCm"
                type="number"
                min={1}
                inputMode="numeric"
                className={inputClass}
              />
            </Field>
            <Field label={t("sizeHeight")} htmlFor="c-heightCm">
              <input
                id="c-heightCm"
                name="heightCm"
                type="number"
                min={1}
                inputMode="numeric"
                className={inputClass}
              />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("budget")} htmlFor="c-budgetNpr" hint={t("budgetHint")}>
              <input
                id="c-budgetNpr"
                name="budgetNpr"
                type="number"
                min={0}
                inputMode="numeric"
                className={inputClass}
              />
            </Field>
            <Field label={t("deadline")} htmlFor="c-deadline" hint={t("deadlineHint")}>
              <input
                id="c-deadline"
                name="deadline"
                type="date"
                className={inputClass}
              />
            </Field>
          </div>

          {/*
            Reference photographs. They go to private storage and are
            re-encoded on the way in — a photograph of somebody's living
            room carries GPS coordinates, and this is an unauthenticated
            form. See lib/inquiries/references.ts.
          */}
          <Field
            label={t("references")}
            htmlFor="c-references"
            hint={t("referencesHint")}
          >
            <input
              id="c-references"
              name="references"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff"
              multiple
              className="w-full text-sm text-ink-muted file:mr-3 file:border file:border-line file:bg-paper file:px-4 file:py-2 file:text-sm file:text-ink"
            />
          </Field>
        </>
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

      {/* aria-busy, not just a changed label: it tells assistive
          technology the region is working, which a label change alone
          does not. */}
      <div className="flex justify-center pt-1">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="inline-flex items-center gap-2.5 rounded-lg bg-[#0a0a0a] text-white px-8 py-3 text-sm font-medium hover:bg-[#262626] active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-wait"
        >
          {pending && (
            <span
              aria-hidden="true"
              className="w-3.5 h-3.5 border border-paper/40 border-t-paper rounded-full animate-spin motion-reduce:animate-none"
            />
          )}
          {pending ? c("sending") : isCommission ? t("send") : c("send")}
        </button>
      </div>
    </form>
  );
}
