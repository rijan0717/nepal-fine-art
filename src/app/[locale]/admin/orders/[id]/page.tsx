/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDb, Order } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { advanceOrderAction } from "@/lib/orders/actions";
import { STATUS_LABEL, nextStatuses } from "@/lib/orders/state-machine";
import type { OrderStatus } from "@/lib/orders/types";
import { OrderStatusForm } from "@/components/admin/order-status-form";
import { PROVINCES } from "@/lib/shipping/nepal";
import { getPaymentForOrder } from "@/lib/payments/receipts";
import { PaymentPanel } from "@/components/admin/payment-panel";

/** Province codes are what the order stores; people read names. */
function provinceName(code: string | null | undefined): string | null {
  if (!code) return null;
  return PROVINCES.find((p) => p.code === code)?.nameEn ?? code;
}

export const metadata = { title: "Order", robots: { index: false } };

export default async function AdminOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;

  await connectDb();
  const order: any = await Order.findById(id).populate("user", "email").lean();

  if (!order) notFound();

  const advance = advanceOrderAction.bind(null, String(order._id));
  const allowed = nextStatuses(order.status as OrderStatus);

  const payment = await getPaymentForOrder(String(order._id));

  return (
    <div>
      <Link
        href="/admin/orders"
        className="text-sm text-ink-muted hover:text-ink underline underline-offset-4"
      >
        All orders
      </Link>

      <div className="mt-4 mb-8 flex items-start justify-between gap-6">
        <div>
          <h1 className="text-3xl text-ink tabular-nums mb-1">{order.orderNo}</h1>
          <p className="text-sm text-ink-muted">
            {STATUS_LABEL[order.status as OrderStatus]} · {order.paymentStatus} · placed{" "}
            {new Date(order.placedAt).toLocaleDateString("en-GB")}
          </p>
        </div>
        <p className="text-2xl text-ink tabular-nums">
          Rs {Number(order.totalNpr).toLocaleString("en-IN")}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section className="border border-line bg-paper">
            <h2 className="px-5 py-3 border-b border-line text-sm font-medium text-ink">
              Items
            </h2>
            <ul>
              {(order.items ?? []).map((item: any) => (
                <li
                  key={String(item._id)}
                  className="px-5 py-4 border-b border-line last:border-0 flex justify-between gap-4"
                >
                  <div>
                    <p className="text-ink">{item.titleEn}</p>
                    {item.titleNe && (
                      <p lang="ne" className="text-sm text-ink-muted">
                        {item.titleNe}
                      </p>
                    )}
                    {item.framingLabel && (
                      <p className="text-xs text-ink-faint mt-1">
                        Framing: {item.framingLabel}
                      </p>
                    )}
                  </div>
                  <p className="text-ink tabular-nums whitespace-nowrap">
                    Rs {Number(item.unitPriceNpr).toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-line bg-paper">
            <h2 className="px-5 py-3 border-b border-line text-sm font-medium text-ink">
              Timeline
            </h2>
            {(order.statusEvents ?? []).length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-muted">
                No changes recorded yet.
              </p>
            ) : (
              <ol>
                {[...(order.statusEvents ?? [])].reverse().map((e: any) => (
                  <li
                    key={String(e._id)}
                    className="px-5 py-3 border-b border-line last:border-0 flex justify-between gap-4 text-sm"
                  >
                    <span className="text-ink">{STATUS_LABEL[e.status as OrderStatus]}</span>
                    <span className="text-ink-faint">
                      {new Date(e.createdAt).toLocaleString("en-GB")}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="space-y-8">
          <OrderStatusForm
            action={advance}
            current={order.status as OrderStatus}
            allowed={allowed}
            courier={order.courier}
            trackingNo={order.trackingNo}
          />

          {/* Verifying the payment is separate from advancing the order
              on purpose: confirming money arrived and releasing the
              artwork are two decisions, and bundling them means one
              mis-click does both. */}
          {payment && (
            <PaymentPanel
              paymentId={payment.id}
              method={payment.method}
              status={payment.status}
              amountLabel={`NPR ${payment.amountNpr.toLocaleString("en-IN")}`}
              receiptKey={payment.receiptKey}
              verifiedAt={
                payment.verifiedAt
                  ? new Date(payment.verifiedAt).toLocaleString("en-GB")
                  : null
              }
            />
          )}

          <section className="border border-line bg-paper p-5">
            <h2 className="text-sm font-medium text-ink mb-3">Customer</h2>
            <p className="text-sm text-ink-muted">
              {order.user?.email ?? order.guestEmail}
            </p>
            {order.guestPhone && (
              <p className="text-sm text-ink-muted">{order.guestPhone}</p>
            )}
            {order.shippingAddress && (
              <address className="mt-3 text-sm text-ink-muted not-italic">
                {order.shippingAddress.fullName}
                <br />
                {order.shippingAddress.line1}
                {order.shippingAddress.line2 && (
                  <>
                    <br />
                    {order.shippingAddress.line2}
                  </>
                )}
                <br />
                {[
                  order.shippingAddress.municipality,
                  order.shippingAddress.district,
                  // Stored as a code; a courier label needs the name.
                  provinceName(order.shippingAddress.province),
                  order.shippingAddress.postalCode,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </address>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
