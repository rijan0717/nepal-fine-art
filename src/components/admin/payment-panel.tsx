"use client";

import { useState, useTransition } from "react";
import { verifyBankTransferAction } from "@/lib/orders/actions";

/**
 * Verifying a bank transfer.
 *
 * The decision that moves money, so it states the amount next to the
 * buttons rather than relying on the administrator remembering what they
 * opened. Approving here only marks the PAYMENT confirmed — advancing the
 * ORDER, which is what releases the artwork, is still a separate,
 * deliberate step in the panel above.
 */
export function PaymentPanel({
  paymentId,
  method,
  status,
  amountLabel,
  receiptKey,
  verifiedAt,
}: {
  paymentId: string;
  method: string;
  status: string;
  amountLabel: string;
  receiptKey: string | null;
  verifiedAt: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const settled = status === "CONFIRMED" || status === "FAILED";

  function decide(approve: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await verifyBankTransferAction(paymentId, approve);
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

      {receiptKey ? (
        <p className="text-sm mb-4">
          {/*
            A plain anchor, not next/link: this is a file download from a
            route handler, not a page navigation. It downloads rather than
            opening inline — a PDF rendered in this origin is a risk the
            gallery does not need to take.
          */}
          <a
            href={`/api/receipts/${receiptKey}`}
            className="text-ink underline underline-offset-4"
          >
            Download the buyer&rsquo;s receipt
          </a>
        </p>
      ) : (
        <p className="text-sm text-ink-faint mb-4">
          The buyer has not sent proof of payment yet.
        </p>
      )}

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
