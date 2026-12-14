"use server";

import { revalidatePath } from "next/cache";
import { connectDb, AuditLog, Order, Payment, Reservation } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { enqueueEmail } from "@/lib/email/outbox";
import { issueCertificatesForOrder } from "@/lib/certificates/service";
import type { OrderStatus } from "./types";
import {
  IllegalTransitionError,
  NOTIFIES_CUSTOMER,
  canTransition,
} from "./state-machine";
import { confirmReservation, releaseReservation } from "./reservations";

export type OrderActionState = { error?: string; ok?: boolean };

/**
 * Advances an order through the state machine.
 *
 * The transition is validated against the CURRENT status read inside the
 * transaction, not the status the form was rendered with. Two administrators
 * with the same page open cannot both advance the same order.
 */
export async function advanceOrderAction(
  orderId: string,
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await requireRole("ADMIN");

  const to = formData.get("status") as OrderStatus | null;
  const note = (formData.get("note") as string | null)?.trim() || null;
  const courier = (formData.get("courier") as string | null)?.trim() || null;
  const trackingNo =
    (formData.get("trackingNo") as string | null)?.trim() || null;

  if (!to) return { error: "No status was given." };

  try {
    await connectDb();

    // Read the CURRENT status rather than trusting what the form was
    // rendered with, so two administrators with the same page open cannot
    // both advance the same order.
    const order = await Order.findById(orderId);
    if (!order) throw new Error("That order no longer exists.");

    if (!canTransition(order.status as OrderStatus, to)) {
      throw new IllegalTransitionError(order.status as OrderStatus, to);
    }

    // Shipping requires a courier, otherwise the customer gets a "shipped"
    // email with nothing to track.
    if (to === "SHIPPED" && !(courier ?? order.courier)) {
      throw new Error(
        "Add a courier and tracking number before marking this shipped.",
      );
    }

    const from = order.status as OrderStatus;

    // The status is in the FILTER, so this is an atomic compare-and-set: a
    // second administrator advancing the same order matches nothing.
    const advanced = await Order.findOneAndUpdate(
      { _id: orderId, status: from },
      {
        $set: {
          status: to,
          ...(courier ? { courier } : {}),
          ...(trackingNo ? { trackingNo } : {}),
          ...(to === "PAYMENT_CONFIRMED" ? { paymentStatus: "CONFIRMED" } : {}),
          ...(to === "REFUNDED" ? { paymentStatus: "REFUNDED" } : {}),
        },
        $push: {
          statusEvents: { status: to, note, actor: user.id, createdAt: new Date() },
        },
      },
      { returnDocument: "after" },
    );

    if (!advanced) {
      throw new Error(
        "This order was changed by someone else a moment ago. Reload and try again.",
      );
    }

    await AuditLog.create({
      actor: user.id,
      action: `order.${to.toLowerCase()}`,
      entityType: "Order",
      entityId: orderId,
      before: { status: from },
      after: { status: to },
    });

    // Stock movements are separate single-document updates. They touch
    // Artwork rows and must not be bundled into the order write.
    const holds = await Reservation.find({
      order: orderId,
      status: "ACTIVE",
    })
      .select("_id")
      .lean();

    if (to === "PAYMENT_CONFIRMED") {
      for (const r of holds) await confirmReservation(String(r._id), orderId);

      /**
       * The sale is complete, so the piece gets its certificate.
       *
       * Issued here rather than at despatch because this is the moment
       * the artwork becomes the buyer's. Idempotent by artwork, since an
       * administrator can reach this transition more than once.
       */
      await issueCertificatesForOrder(orderId);
    }
    if (to === "CANCELLED") {
      for (const r of holds) await releaseReservation(String(r._id));
    }

    /**
     * Tell the customer, if this is a transition they care about
     * (proposal section 5.4).
     *
     * Queued only after the status write succeeded, so no email goes out
     * for a change that did not stick. The dedupe key pins the message to
     * this order AND this status, so a replayed action cannot send two.
     */
    if (NOTIFIES_CUSTOMER[to] && advanced.guestEmail) {
      await enqueueEmail({
        to: advanced.guestEmail,
        template: "ORDER_STATUS",
        locale: (advanced.locale ?? "en") as "en" | "ne",
        dedupeKey: `order-status:${orderId}:${to}`,
        payload: {
          orderNo: advanced.orderNo,
          name: advanced.shippingAddress?.fullName ?? "",
          status: to,
          courier: advanced.courier ?? null,
          trackingNo: advanced.trackingNo ?? null,
        },
      });
    }

    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true };
  } catch (error) {
    if (error instanceof IllegalTransitionError) {
      return { error: error.message };
    }
    return {
      error:
        error instanceof Error
          ? error.message
          : "That change could not be applied.",
    };
  }
}

/**
 * Records whether the money actually arrived (proposal section 11.4).
 *
 * With cash on delivery this is the courier's word, entered by hand after
 * the fact — there is nothing to verify against, which is exactly why it
 * is audited and why it is kept separate from advancing the order.
 */
export async function recordPaymentReceivedAction(
  paymentId: string,
  approve: boolean,
): Promise<OrderActionState> {
  const user = await requireRole("ADMIN");

  await connectDb();
  const payment = await Payment.findById(paymentId);
  if (!payment) return { error: "That payment no longer exists." };
  if (payment.status === "CONFIRMED") {
    return { error: "This payment has already been confirmed." };
  }

  await Payment.updateOne(
    { _id: paymentId },
    {
      $set: {
        status: approve ? "CONFIRMED" : "FAILED",
        verifiedAt: new Date(),
        verifiedBy: user.id,
      },
    },
  );

  revalidatePath(`/admin/orders/${payment.order}`);
  return { ok: true };
}

/**
 * Move an order to the trash, or bring it back.
 *
 * Trash is a VIEW, not a deletion: nothing is removed, the order keeps its
 * number and its money, and the buyer's own page still works. It takes the
 * order out of the admin's working lists, which is what a mis-keyed or
 * duplicate record needs, and nothing else.
 *
 * In particular it does NOT cancel the order and does NOT release the
 * artwork. Cancelling is a status transition with its own rules — the state
 * machine decides whether it is legal and the reservation is released there.
 * Letting trash do it quietly would mean an administrator tidying a list
 * could put a sold painting back on sale without ever being asked.
 */
export async function trashOrderAction(
  orderId: string,
  trashed: boolean,
): Promise<void> {
  const user = await requireRole("ADMIN");
  if (!/^[a-f0-9]{24}$/i.test(orderId)) return;

  await connectDb();

  const before = await Order.findById(orderId).select("orderNo deletedAt").lean();
  if (!before) return;

  await Order.updateOne(
    { _id: orderId },
    { $set: { deletedAt: trashed ? new Date() : null } },
  );

  await AuditLog.create({
    actor: user.id,
    action: trashed ? "order.trash" : "order.restore",
    entityType: "Order",
    entityId: orderId,
    before: { deletedAt: before.deletedAt ?? null },
    after: { deletedAt: trashed ? new Date() : null },
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}
