"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";
import {
  email,
  pattern,
  required,
  useFieldErrors,
} from "@/lib/forms/validation";
import {
  lookUpOrderAction,
  type OrderLookup,
} from "@/lib/orders/actions-checkout";

/**
 * Guest order tracking (proposal section 5.2).
 *
 * Order number plus the email it was placed with. A wrong email and a
 * non-existent order return the same message, which is what stops this form
 * being used to find out which order numbers are real.
 */
export function TrackForm() {
  const t = useTranslations("checkout");
  const forms = useTranslations("forms");
  const locale = useLocale();
  const [result, setResult] = useState<OrderLookup | null>(null);
  const [pending, startTransition] = useTransition();

  // React resets an uncontrolled form once its action resolves, which would
  // wipe the order number the moment a lookup fails — leaving someone who
  // mistyped their email to retype everything. Keeping the submitted values
  // and feeding them back as defaults restores them on the re-render.
  const [submitted, setSubmitted] = useState({ orderNo: "", email: "" });

  /**
   * The order number as the confirmation email prints it.
   *
   * Checked for shape, never for existence: a form that said "no such
   * order" to a wrong number and something else to a right one would be
   * a way to discover which numbers are real, which is exactly what the
   * identical-answers rule above exists to prevent. This only catches
   * the typo that could not be any order at all.
   */
  const v = useFieldErrors(
    {
      orderNo: [
        required(forms("orderNoRequired")),
        pattern(/^NFA-\d{4}-[A-Z0-9]{4,8}$/i, t("trackOrderNoFormat")),
      ],
      email: [required(forms("emailRequired")), email(forms("emailFormat"))],
    },
    { orderNo: "tk-no", email: "tk-email" },
  );

  function handleSubmit(formData: FormData) {
    const orderNo = String(formData.get("orderNo") ?? "");
    const email = String(formData.get("email") ?? "");
    setSubmitted({ orderNo, email });

    startTransition(async () => {
      setResult(await lookUpOrderAction(orderNo, email));
    });
  }

  const dateFormat = new Intl.DateTimeFormat(
    locale === "ne" ? "ne-NP" : "en-GB",
    { day: "2-digit", month: "short", year: "numeric" },
  );

  return (
    <div className="space-y-10">
      <form
        action={handleSubmit}
        /* Checked before the action rather than inside it: an action that
           returns early still counts as finished, and React empties an
           uncontrolled form once it has. The order number is the field
           somebody has just copied off an email — losing it to a message
           about the email address would be the worst of both. */
        onSubmit={(event) => {
          /* Ours to dispatch: React empties an uncontrolled form when
             the action finishes, and the order number is the field
             somebody has just copied off an email. */
          event.preventDefault();

          const data = new FormData(event.currentTarget);
          if (!v.passes(data)) return;
          handleSubmit(data);
        }}
        className="space-y-5 max-w-sm"
        noValidate
      >
        {result && !result.ok && <FormError message={result.error} />}

        <Field
          label={t("trackOrderNo")}
          htmlFor="tk-no"
          errors={v.errors.orderNo}
        >
          <input
            id="tk-no"
            name="orderNo"
            required
            onBlur={(e) => v.handleBlur("orderNo", e.target.value)}
            {...fieldAria("tk-no", Boolean(v.errors.orderNo))}
            defaultValue={submitted.orderNo}
            placeholder="NFA-0000-XXXXXX"
            autoComplete="off"
            spellCheck={false}
            className={`${inputClass} tabular-nums uppercase`}
          />
        </Field>

        <Field label={t("email")} htmlFor="tk-email" errors={v.errors.email}>
          <input
            id="tk-email"
            name="email"
            type="email"
            required
            onBlur={(e) => v.handleBlur("email", e.target.value)}
            {...fieldAria("tk-email", Boolean(v.errors.email))}
            defaultValue={submitted.email}
            autoComplete="email"
            className={inputClass}
          />
        </Field>

        <button
          type="submit"
          disabled={pending}
          className="bg-ink text-paper px-7 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {pending ? t("trackSearching") : t("trackSubmit")}
        </button>
      </form>

      {result?.ok && (
        <section className="border border-line p-6 max-w-xl">
          <h2 className="text-xl text-ink mb-4 tabular-nums">{result.orderNo}</h2>

          <dl className="space-y-2 text-sm mb-6">
            <Pair label={t("statusLabel")} value={t(`status.${result.status}`)} />
            <Pair
              label={t("placedOn")}
              value={dateFormat.format(new Date(result.placedAt))}
            />
            <Pair
              label={t("total")}
              value={`NPR ${result.totalNpr.toLocaleString(
                locale === "ne" ? "ne-NP" : "en-IN",
              )}`}
            />
            {result.courier && <Pair label={t("courier")} value={result.courier} />}
            {result.trackingNo && (
              <Pair label={t("trackingNo")} value={result.trackingNo} />
            )}
          </dl>

          <ul className="border-t border-line">
            {result.items.map((item, i) => (
              <li
                key={`${item.titleEn}-${i}`}
                className="border-b border-line py-2 text-sm text-ink-muted"
              >
                {(locale === "ne" && item.titleNe) || item.titleEn}
              </li>
            ))}
          </ul>

          {/* The timeline is the customer's view: what happened and when,
              without the internal notes kept against each step. */}
          <ol className="mt-6 space-y-2">
            {result.timeline.map((event, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="text-ink-faint tabular-nums whitespace-nowrap">
                  {dateFormat.format(new Date(event.createdAt))}
                </span>
                <span className="text-ink">{t(`status.${event.status}`)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-ink text-right">{value}</dd>
    </div>
  );
}
