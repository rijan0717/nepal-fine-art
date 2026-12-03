/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { connectDb, Order } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { STATUS_LABEL } from "@/lib/orders/state-machine";
import type { OrderStatus } from "@/lib/orders/types";

export const metadata = { title: "Orders", robots: { index: false } };

const STATUS_STYLE: Record<string, string> = {
  PLACED: "text-accent-ink border-accent",
  PAYMENT_CONFIRMED: "text-available border-available",
  SHIPPED: "text-ink border-ink",
  DELIVERED: "text-available border-available",
  CANCELLED: "text-ink-faint border-line",
  REFUNDED: "text-danger border-danger",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("ADMIN");
  await connectDb();
  const { status } = await searchParams;

  const orders: any[] = await Order.find(
    status ? { status: status as OrderStatus } : {},
  )
    .populate("user", "email")
    .sort({ placedAt: -1 })
    .limit(100)
    .lean();

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Orders</h1>
      <p className="text-sm text-ink-muted mb-8">
        {orders.length} shown{status ? ` · ${STATUS_LABEL[status as OrderStatus]}` : ""}
      </p>

      {orders.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">No orders yet.</p>
        </div>
      ) : (
        <div className="border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="px-4 py-3 font-medium text-ink-muted">Order</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Customer</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Items</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Total</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Payment</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Status</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Placed</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o: any) => (
                <tr key={String(o._id)} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/orders/${String(o._id)}`}
                      className="text-ink hover:underline underline-offset-4 tabular-nums"
                    >
                      {o.orderNo}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {o.user?.email ?? o.guestEmail}
                    {!o.user && (
                      <span className="ml-2 text-xs text-ink-faint">guest</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {o.items.length}
                  </td>
                  <td className="px-4 py-3 text-ink tabular-nums">
                    Rs {Number(o.totalNpr).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {o.paymentStatus}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs border px-2 py-1 ${STATUS_STYLE[o.status] ?? "text-ink-muted border-line"}`}
                    >
                      {STATUS_LABEL[o.status as OrderStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-faint">
                    {new Date(o.placedAt).toLocaleDateString("en-GB")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
