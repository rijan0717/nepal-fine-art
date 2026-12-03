"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { uploadReceiptAction } from "@/lib/payments/actions";
import type { ReceiptResult } from "@/lib/payments/receipts";
import { Field, FormError } from "@/components/ui/field";

/**
 * Where the buyer sends proof of their bank transfer.
 *
 * Shown on the confirmation page, which a guest reaches through the
 * tracking token in the URL — so this works without an account, which is
 * the whole point: most buyers here check out as guests.
 */
export function ReceiptUpload({
  orderNo,
  trackingToken,
  alreadyUploaded,
}: {
  orderNo: string;
  trackingToken: string | undefined;
  alreadyUploaded: boolean;
}) {
  const t = useTranslations("checkout");
  const action = uploadReceiptAction.bind(null, orderNo, trackingToken);
  const [state, formAction, pending] = useActionState<
    ReceiptResult | Record<string, never>,
    FormData
  >(action, {});

  const done = "ok" in state && state.ok;
  const error = "ok" in state && !state.ok ? state.error : undefined;

  if (alreadyUploaded && !done) {
    return (
      <p role="status" className="text-sm text-ink-muted">
        {t("receiptReceived")}
      </p>
    );
  }

  if (done) {
    return (
      <p role="status" className="border-l-2 border-available bg-paper p-4 text-sm text-ink">
        {t("receiptThanks")}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <FormError message={error} />

      <Field
        label={t("receiptLabel")}
        htmlFor="receipt-file"
        hint={t("receiptHint")}
      >
        <input
          id="receipt-file"
          name="receipt"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
          className="block w-full text-sm text-ink file:mr-4 file:border file:border-line file:bg-paper file:px-4 file:py-2 file:text-sm file:text-ink hover:file:border-ink-faint"
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-6 py-2.5 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending ? t("receiptSending") : t("receiptSend")}
      </button>
    </form>
  );
}
