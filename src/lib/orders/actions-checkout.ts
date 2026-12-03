"use server";

import { connectDb, Order } from "@/lib/db";
import { consumeByIp, RULES } from "@/lib/security/rate-limit";
import { peekSessionUser } from "@/lib/auth/session";
import { placeOrder, type CheckoutInput, type PlaceOrderResult } from "./checkout";
import { isValidOrderNo, normaliseOrderNo } from "./order-number";
import type { OrderStatus } from "./types";

/**
 * The public, unauthenticated entry points into the order system.
 *
 * `checkout.ts` holds the logic; this file is the boundary — rate limiting
 * and nothing else gets to decide who may call it. Both actions are reachable
 * by anyone on the internet, so both count against a shared limit before they
 * touch the database.
 */

export async function placeOrderAction(
  input: CheckoutInput,
): Promise<PlaceOrderResult> {
  const limit = await consumeByIp(RULES.checkout);
  if (limit.limited) {
    return {
      ok: false,
      error: "Too many attempts just now. Please wait a few minutes and retry.",
    };
  }

  return placeOrder(input);
}

export type OrderLookup =
  | {
      ok: true;
      orderNo: string;
      status: OrderStatus;
      placedAt: string;
      totalNpr: number;
      courier: string | null;
      trackingNo: string | null;
      items: { titleEn: string; titleNe: string | null }[];
      timeline: { status: OrderStatus; createdAt: string }[];
    }
  | { ok: false; error: string };

/**
 * Finds an order from the number and the email it was placed with
 * (proposal section 5.2 — tracking without an account).
 *
 * Both halves are required, and a mismatch returns the same wording as a
 * number that does not exist. Saying "that order exists but the email is
 * wrong" would turn the tracking form into an oracle for guessing which
 * order numbers are real.
 *
 * The timeline returned is the customer's view: statuses and when they
 * happened. Internal notes and the acting administrator stay in the admin.
 */
export async function lookUpOrderAction(
  orderNoRaw: string,
  emailRaw: string,
): Promise<OrderLookup> {
  const NOT_FOUND =
    "No order matches that number and email address. Check both and try again.";

  const limit = await consumeByIp(RULES.orderLookup);
  if (limit.limited) {
    return {
      ok: false,
      error: "Too many lookups just now. Please wait a few minutes and retry.",
    };
  }

  const orderNo = normaliseOrderNo(String(orderNoRaw ?? ""));
  const email = String(emailRaw ?? "").trim().toLowerCase();

  if (!isValidOrderNo(orderNo) || !email.includes("@")) {
    return { ok: false, error: NOT_FOUND };
  }

  await connectDb();

  const user = await peekSessionUser();
  const order = await Order.findOne({
    orderNo,
    // A signed-in buyer can see their own order whatever address it carries;
    // everyone else must know the email it was placed with.
    ...(user ? { $or: [{ guestEmail: email }, { user: user.id }] } : { guestEmail: email }),
  })
    .select("orderNo status placedAt totalNpr courier trackingNo items statusEvents")
    .lean();

  if (!order) return { ok: false, error: NOT_FOUND };

  return {
    ok: true,
    orderNo: order.orderNo,
    status: order.status as OrderStatus,
    placedAt: new Date(order.placedAt).toISOString(),
    totalNpr: order.totalNpr,
    courier: order.courier ?? null,
    trackingNo: order.trackingNo ?? null,
    items: order.items.map((i) => ({
      titleEn: i.titleEn,
      titleNe: i.titleNe ?? null,
    })),
    timeline: order.statusEvents.map((e) => ({
      status: e.status as OrderStatus,
      createdAt: new Date(e.createdAt ?? order.placedAt).toISOString(),
    })),
  };
}
