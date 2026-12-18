"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import {
  submitInquiryAction,
  type InquiryState,
} from "@/lib/inquiries/actions";
import { Field, fieldAria, inputClass } from "@/components/ui/field";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import {
  email,
  minLength,
  phoneNumber,
  required,
  useFieldErrors,
} from "@/lib/forms/validation";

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
  const forms = useTranslations("forms");
  const [state, action, pending] = useActionState<InquiryState, FormData>(
    submitInquiryAction,
    {},
  );

  const confirmation = useRef<HTMLDivElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);

  /**
   * The same rules the server applies, applied before the round trip.
   *
   * The server remains the authority — see lib/forms/validation.ts — but
   * a visitor who mistypes their address should learn it where they
   * typed it, in the page's own language, rather than from a browser
   * bubble or from a form that comes back at them a second later.
   */
  const v = useFieldErrors(
    {
      name: [required(forms("nameRequired")), minLength(2, forms("nameShort"))],
      email: [required(forms("emailRequired")), email(forms("emailFormat"))],
      /* Required, and not held to a Nepali number: the gallery answers
         enquiries by phone, and collectors write from abroad. The strict
         Nepali rule stays where a courier has to ring the number. */
      phone: [
        required(forms("phoneRequired")),
        phoneNumber(forms("phoneAnyFormat")),
      ],
      message: [
        required(forms("messageRequired")),
        minLength(10, forms("messageShort")),
      ],
    },
    {
      name: "c-name",
      email: "c-email",
      phone: "c-phone",
      message: "c-message",
    },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  // Move focus to whatever just appeared. Without this the page looks
  // unchanged to anyone not watching the top of the form — which
  // includes every screen-reader user and anyone who submitted from the
  // bottom of a long page on a phone.
  useEffect(() => {
    if (state.ok) confirmation.current?.focus();
    // Only for a failure that belongs to no field. A field's own message
    // now takes the cursor to that field, which is nearer the correction.
    else if (state.error) errorSummary.current?.focus();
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

  /*
    What the browser found and what the server found, in one list.

    The browser's answer wins where both have something to say about the
    same field: it is the more recent of the two, because the server's
    copy belongs to the submission that was just corrected.
  */
  const f: Record<string, string[] | undefined> = {
    ...state.fieldErrors,
    ...v.errors,
  };
  const isCommission = variant === "COMMISSION";

  return (
    <form
      ref={formRef}
      /* `action` is the dispatch from `useActionState`, kept here as the
         path for a browser with no JavaScript. With JavaScript the
         handler below drives the submission instead. */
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
      /*
        `@container`, not `sm:`, because this form has three homes of very
        different widths — the home page's half-column, the narrow panel
        on /contact, and the reading measure on /commissions — and a
        viewport breakpoint cannot tell them apart. On a 1440px screen
        `sm:grid-cols-2` would pair the fields in all three, including
        the 448px panel where two inputs leave no room to read what you
        typed. The container query asks the only question that matters:
        how wide is THIS form.
      */
      className="@container space-y-5 max-w-lg"
      noValidate
    >
      <input type="hidden" name="type" value={variant} />

      {/*
        ONLY WHAT IS NOT A FIELD.

        This used to repeat every field's message at the top, as a list of
        links down to the inputs. It read as the form complaining twice
        about the same thing, and the duplicate is the copy furthest from
        where the correction is made. Each message now lives under its own
        input, where someone fixing it is already looking, and submit puts
        the cursor in the first field that needs attention — so nothing is
        missed by someone who pressed send from the foot of a long page.

        What remains here is the failure that belongs to no field: the
        rate limit, the network, the gallery's mail refusing the message.
        That has nowhere else to go.
      */}
      {state.error && (
        <div
          ref={errorSummary}
          tabIndex={-1}
          role="alert"
          className="border-l-2 border-danger bg-paper p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <p className="text-sm text-danger">{state.error}</p>
        </div>
      )}

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {/* Two short fields on one line once the FORM — not the window —
          is 30rem wide. Three stacked single-line inputs made the form
          tall enough that the home page's contact block ran a long way
          past the column of details beside it, which read as a layout
          fault rather than as space.

          30rem is measured, not chosen for being round. The form comes
          to 448px in the panel on /contact, where it must stay in one
          column, and to 510px and 512px in its other two homes, where
          it should pair. A named breakpoint put the line at one end of
          that range or the other: `@md` is 448px exactly, and `@lg` is
          512px, which the home page missed by two pixels. 480px sits
          clear of both edges, so neither side turns on a rounding. */}
      <div className="grid gap-5 @min-[30rem]:grid-cols-2">
        <Field label={c("name")} htmlFor="c-name" errors={f.name}>
          <input
            id="c-name"
            name="name"
            required
            autoComplete="name"
            placeholder={c("namePlaceholder")}
            onBlur={(e) => v.handleBlur("name", e.target.value)}
            className={inputClass}
            {...fieldAria("c-name", Boolean(f.name))}
          />
        </Field>

        <Field label={c("email")} htmlFor="c-email" errors={f.email}>
          <input
            id="c-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder={c("emailPlaceholder")}
            onBlur={(e) => v.handleBlur("email", e.target.value)}
            className={inputClass}
            {...fieldAria("c-email", Boolean(f.email))}
          />
        </Field>
      </div>

      <Field label={c("phone")} htmlFor="c-phone" errors={f.phone}>
        <input
          id="c-phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          inputMode="tel"
          placeholder={c("phonePlaceholder")}
          onBlur={(e) => v.handleBlur("phone", e.target.value)}
          className={inputClass}
          {...fieldAria("c-phone", Boolean(f.phone))}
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
        errors={f.message}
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
          onBlur={(e) => v.handleBlur("message", e.target.value)}
          className={inputClass}
          {...fieldAria("c-message", Boolean(f.message))}
        />
      </Field>

      {/* aria-busy, not just a changed label: it tells assistive
          technology the region is working, which a label change alone
          does not.

          LEFT, NOT CENTRED. This was the only form on the site that
          centred its submit — every other one, from sign-in to checkout
          to /verify, starts it at the same edge as the fields above it.
          A centred button under four left-aligned inputs reads as
          something that came loose, and it puts the primary action
          furthest from where the eye leaves the last field. */}
      <div className="flex pt-1">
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
