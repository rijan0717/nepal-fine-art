import "server-only";
import { connectDb, Order, Payment } from "@/lib/db";
import { peekSessionUser } from "@/lib/auth/session";
import { isValidOrderNo } from "./order-number";
import { trackingTokenMatches } from "./checkout";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "./types";

/** What a customer may see about their own order. Internal notes, the acting
 *  administrator and the audit trail are not part of it. */
export type CustomerOrder = {
  orderNo: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** How the buyer chose to pay. Null only for an order placed before the
   *  payment record existed. */
  paymentMethod: PaymentMethod | null;
  /**
   * The payment, returned with the order rather than looked up again.
   * `receiptKey` is only ever a storage key — there is no URL to a
   * receipt, and the only way to read one is the admin-guarded route.
   */
  payment: { status: PaymentStatus; receiptKey: string | null } | null;
  placedAt: Date;
  subtotalNpr: number;
  shippingNpr: number;
  totalNpr: number;
  email: string;
  courier: string | null;
  trackingNo: string | null;
  address: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    municipality: string | null;
    district: string | null;
    province: string | null;
    postalCode: string | null;
  };
  items: { titleEn: string; titleNe: string | null; unitPriceNpr: number }[];
  timeline: { status: OrderStatus; createdAt: Date }[];
};

/**
 * An order, if the caller is entitled to it.
 *
 * Two ways in, and no third: the single-use tracking token issued at
 * checkout, or being signed in as the account the order belongs to. An order
 * number alone is never enough — it ends up in emails, on courier slips and
 * in browser history, so treating it as a credential would be a mistake.
 *
 * Returns null for "no such order" and for "not yours" alike, so the page
 * can 404 both without distinguishing them to a prober.
 */
export async function getCustomerOrder(
  orderNo: string,
  trackingToken: string | undefined,
): Promise<CustomerOrder | null> {
  if (!isValidOrderNo(orderNo)) return null;

  await connectDb();

  const order = await Order.findOne({ orderNo }).lean();
  if (!order) return null;

  const payment = await Payment.findOne({ order: order._id })
    .select("method status receiptUrl")
    .lean();

  const user = await peekSessionUser();
  const owned = Boolean(user && order.user && String(order.user) === user.id);

  if (!owned && !trackingTokenMatches(order, trackingToken)) return null;

  return {
    orderNo: order.orderNo,
    status: order.status as OrderStatus,
    paymentStatus: order.paymentStatus as PaymentStatus,
    paymentMethod: (payment?.method as PaymentMethod) ?? null,
    payment: payment
      ? {
          status: payment.status as PaymentStatus,
          receiptKey: payment.receiptUrl ?? null,
        }
      : null,
    placedAt: new Date(order.placedAt),
    subtotalNpr: order.subtotalNpr,
    shippingNpr: order.shippingNpr,
    totalNpr: order.totalNpr,
    email: order.guestEmail ?? user?.email ?? "",
    courier: order.courier ?? null,
    trackingNo: order.trackingNo ?? null,
    address: {
      fullName: order.shippingAddress?.fullName ?? "",
      phone: order.shippingAddress?.phone ?? "",
      line1: order.shippingAddress?.line1 ?? "",
      line2: order.shippingAddress?.line2 ?? null,
      municipality: order.shippingAddress?.municipality ?? null,
      district: order.shippingAddress?.district ?? null,
      province: order.shippingAddress?.province ?? null,
      postalCode: order.shippingAddress?.postalCode ?? null,
    },
    items: order.items.map((i) => ({
      titleEn: i.titleEn,
      titleNe: i.titleNe ?? null,
      unitPriceNpr: i.unitPriceNpr,
    })),
    timeline: order.statusEvents.map((e) => ({
      status: e.status as OrderStatus,
      createdAt: new Date(e.createdAt ?? order.placedAt),
    })),
  };
}
