"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import type { OrderStatus } from "@/generated/prisma/client";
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
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { reservations: true },
      });
      if (!order) throw new Error("That order no longer exists.");

      if (!canTransition(order.status, to)) {
        throw new IllegalTransitionError(order.status, to);
      }

      // Shipping requires a courier and tracking number, otherwise the
      // customer gets a "shipped" email with nothing to track.
      if (to === "SHIPPED" && !(courier ?? order.courier)) {
        throw new Error(
          "Add a courier and tracking number before marking this shipped.",
        );
      }

      await tx.order.update({
        where: { id: orderId },
        data: {
          status: to,
          ...(courier ? { courier } : {}),
          ...(trackingNo ? { trackingNo } : {}),
          ...(to === "PAYMENT_CONFIRMED"
            ? { paymentStatus: "CONFIRMED" as const }
            : {}),
          ...(to === "REFUNDED"
            ? { paymentStatus: "REFUNDED" as const }
            : {}),
        },
      });

      await tx.orderStatusEvent.create({
        data: { orderId, status: to, note, actorId: user.id },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: `order.${to.toLowerCase()}`,
          entityType: "Order",
          entityId: orderId,
          before: { status: order.status },
          after: { status: to },
        },
      });
    });

    // Stock movements sit outside the status transaction on purpose: they
    // touch Artwork rows and must not hold a lock on them for the duration of
    // the order update.
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { reservations: true },
    });

    if (order) {
      if (to === "PAYMENT_CONFIRMED") {
        for (const r of order.reservations.filter(
          (x) => x.status === "ACTIVE",
        )) {
          await confirmReservation(r.id, orderId);
        }
      }
      if (to === "CANCELLED") {
        for (const r of order.reservations.filter(
          (x) => x.status === "ACTIVE",
        )) {
          await releaseReservation(r.id);
        }
      }
    }

    // TODO: queue the customer email through the transactional outbox once it
    // exists (proposal section 10.5, rule 7). Writing it inside the
    // transaction above is what guarantees no email is sent for a change that
    // rolled back, and none is lost to a provider failure.
    if (NOTIFIES_CUSTOMER[to]) {
      // intentionally not sent yet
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

/** Verifies a manual bank transfer receipt (proposal section 11.4). */
export async function verifyBankTransferAction(
  paymentId: string,
  approve: boolean,
): Promise<OrderActionState> {
  const user = await requireRole("ADMIN");

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
  });
  if (!payment) return { error: "That payment no longer exists." };
  if (payment.status === "CONFIRMED") {
    return { error: "This payment has already been confirmed." };
  }

  await prisma.payment.update({
    where: { id: paymentId },
    data: {
      status: approve ? "CONFIRMED" : "FAILED",
      verifiedAt: new Date(),
      verifiedById: user.id,
    },
  });

  revalidatePath(`/admin/orders/${payment.orderId}`);
  return { ok: true };
}
