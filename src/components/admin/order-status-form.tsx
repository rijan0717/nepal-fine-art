"use client";

import { useActionState } from "react";
import type { OrderStatus } from "@/generated/prisma/client";
import type { OrderActionState } from "@/lib/orders/actions";
import { STATUS_LABEL } from "@/lib/orders/state-machine";
import { Field, FormError, inputClass } from "@/components/ui/field";

/**
 * Advances an order.
 *
 * The dropdown only ever offers transitions that are legal from the current
 * status — the state machine decides, not the UI. An administrator is never
 * shown an option that will be rejected, and the server re-checks anyway
 * against the status read inside its own transaction.
 */
export function OrderStatusForm({
  action,
  current,
  allowed,
  courier,
  trackingNo,
}: {
  action: (
    state: OrderActionState,
    formData: FormData,
  ) => Promise<OrderActionState>;
  current: OrderStatus;
  allowed: readonly OrderStatus[];
  courier: string | null;
  trackingNo: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  if (allowed.length === 0) {
    return (
      <div className="border border-line bg-paper p-5">
        <p className="text-sm text-ink-muted">
          This order is {STATUS_LABEL[current].toLowerCase()} and cannot be
          changed further.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="border border-line bg-paper p-5 space-y-4">
      <FormError message={state.error} />

      {state.ok && (
        <p role="status" className="text-sm text-available">
          Order updated.
        </p>
      )}

      <Field label="Move to" htmlFor="status">
        <select id="status" name="status" className={inputClass} required>
          {allowed.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Courier"
          htmlFor="courier"
          hint="Required before marking shipped."
        >
          <input
            id="courier"
            name="courier"
            defaultValue={courier ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Tracking number" htmlFor="trackingNo">
          <input
            id="trackingNo"
            name="trackingNo"
            defaultValue={trackingNo ?? ""}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Note" htmlFor="note" hint="Recorded on the order timeline.">
        <input id="note" name="note" className={inputClass} />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending ? "Updating…" : "Update order"}
      </button>
    </form>
  );
}
