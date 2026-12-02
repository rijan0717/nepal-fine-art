import type { OrderStatus } from "@/generated/prisma/client";

/**
 * Order state machine — proposal section 10.5, rule 6.
 *
 * Only the transitions listed here are permitted. Stated as data rather than
 * as scattered `if` checks so that the whole set of legal moves is visible in
 * one place and can be tested exhaustively.
 *
 * What this prevents, concretely:
 *   - PLACED -> SHIPPED, which would despatch an unpaid order
 *   - REFUNDED -> anything, which would refund twice
 *   - DELIVERED -> CANCELLED, which would cancel a completed sale
 */
export const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["PAYMENT_CONFIRMED", "CANCELLED"],
  PAYMENT_CONFIRMED: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["PACKED", "CANCELLED", "REFUNDED"],
  PACKED: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "RETURN_REQUESTED"],
  DELIVERED: ["RETURN_REQUESTED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
} as const;

/** Statuses from which an order can no longer move. */
export const TERMINAL: readonly OrderStatus[] = ["CANCELLED", "REFUNDED"];

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[from];
}

/** Which transitions send an email to the customer (proposal section 5.4). */
export const NOTIFIES_CUSTOMER: Record<OrderStatus, boolean> = {
  PLACED: true,
  PAYMENT_CONFIRMED: true,
  PROCESSING: false,
  PACKED: true,
  SHIPPED: true,
  DELIVERED: true,
  CANCELLED: true,
  RETURN_REQUESTED: true,
  RETURNED: true,
  REFUNDED: true,
};

export class IllegalTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly to: OrderStatus,
  ) {
    super(
      `An order cannot move from ${from} to ${to}. Allowed from ${from}: ${
        TRANSITIONS[from].join(", ") || "nothing — this status is final"
      }.`,
    );
    this.name = "IllegalTransitionError";
  }
}

/** Human-readable labels for the admin timeline. */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: "Placed",
  PAYMENT_CONFIRMED: "Payment confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
};
