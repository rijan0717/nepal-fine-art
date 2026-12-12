"use client";

import { useState, useTransition } from "react";
import { recordPaymentReceivedAction } from "@/lib/orders/actions";

/**
 * Recording that a cash-on-delivery payment arrived.
 *
 * The decision that moves money, so it states the amount next to the
 * buttons rather than relying on the administrator remembering what they
 * opened. Marking it received only marks the PAYMENT confirmed — advancing
 * the ORDER, which is what releases the artwork, is still a separate,
 * deliberate step in the panel above.
 */
export function PaymentPanel({
  paymentId,
  method,
  status,
  amountLabel,
  verifiedAt,
}: {
  paymentId: string;
  method: string;
  status: string;
  amountLabel: string;
  verifiedAt: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const settled = status === "CONFIRMED" || status === "FAILED";

  function decide(approve: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await recordPaymentReceivedAction(paymentId, approve);
      if (result.error) setError(result.error);
      else setDone(approve ? "Marked as received." : "Marked as not received.");
    });
  }

  return (
    <section className="border border-line p-5 mt-6">
      <h2 className="text-xl text-ink mb-3">Payment</h2>

      <dl className="space-y-1 text-sm mb-4">
        <Row label="Method" value={method.replace(/_/g, " ").toLowerCase()} />
        <Row label="Amount" value={amountLabel} />
        <Row label="Status" value={status.replace(/_/g, " ").toLowerCase()} />
        {verifiedAt && <Row label="Verified" value={verifiedAt} />}
      </dl>

      {error && (
        <p role="alert" className="text-sm text-danger mb-3">
          {error}
        </p>
      )}

      {done ? (
        <p role="status" className="text-sm text-available">
          {done} Reload to see the updated status.
        </p>
      ) : settled ? (
        <p className="text-sm text-ink-faint">
          This payment has been settled. Refund it through the order status
          above rather than here.
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => decide(true)}
            className="bg-ink text-paper px-5 py-2 text-sm hover:bg-deep transition-colors disabled:opacity-50"
          >
            {pending ? "…" : "Mark as received"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => decide(false)}
            className="border border-danger text-danger px-5 py-2 text-sm hover:bg-danger hover:text-paper transition-colors disabled:opacity-50"
          >
            Not received
          </button>
        </div>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-ink text-right capitalize">{value}</dd>
    </div>
  );
}
