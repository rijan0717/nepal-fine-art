/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { connectDb, Order, Reservation } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { trashOrderAction } from "@/lib/orders/actions";
import {
  parseListParams,
  searchRegex,
  sortSpec,
} from "@/lib/admin/list-params";
import {
  ListToolbar,
  Pager,
  SortableHead,
} from "@/components/admin/list-chrome";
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

/**
 * The views along the top of the table.
 *
 * Grouped by what an administrator is actually doing when they open this
 * screen — chasing payment, packing, or looking something up — rather than
 * by listing all ten statuses as ten filters. A status filter is still
 * available through the URL, and the status column still says exactly where
 * each order is.
 *
 * `holds` is not an order view at all, and there is deliberately no "draft
 * order": an order in this application only exists once it has been placed,
 * because the thing that precedes it is a cart holding a reservation, which
 * is not a record of anything anyone has agreed to. `holds` shows those
 * live reservations, which is the question a draft list would have been
 * asked to answer — what is being held right now and by whom.
 */
const VIEWS: Record<string, { label: string; where: Record<string, any> }> = {
  all: { label: "All", where: { deletedAt: null } },
  attention: {
    label: "Needs attention",
    where: {
      deletedAt: null,
      $or: [
        { status: "PLACED" },
        { paymentStatus: "AWAITING_VERIFICATION" },
      ],
    },
  },
  active: {
    label: "Active",
    where: {
      deletedAt: null,
      status: {
        $in: [
          "PLACED",
          "PAYMENT_CONFIRMED",
          "PROCESSING",
          "PACKED",
          "SHIPPED",
          "RETURN_REQUESTED",
        ],
      },
    },
  },
  completed: { label: "Completed", where: { deletedAt: null, status: "DELIVERED" } },
  closed: {
    label: "Cancelled & refunded",
    where: {
      deletedAt: null,
      status: { $in: ["CANCELLED", "RETURNED", "REFUNDED"] },
    },
  },
  trash: { label: "Trash", where: { deletedAt: { $ne: null } } },
} satisfies Record<string, { label: string; where: Record<string, any> }>;

type ViewKey = keyof typeof VIEWS;

/** Sortable columns, as an allowlist — these reach a Mongo sort. */
const SORT_KEYS = ["placedAt", "orderNo", "totalNpr", "status"] as const;

function isViewKey(value: unknown): value is ViewKey {
  return typeof value === "string" && value in VIEWS;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireRole("ADMIN");
  await connectDb();

  const search = await searchParams;
  const { view, status } = search;
  const params = parseListParams(search, {
    sortKeys: SORT_KEYS,
    defaultSort: "placedAt",
  });
  const current: ViewKey | "holds" =
    view === "holds" ? "holds" : isViewKey(view) ? view : "all";

  // Counts for every tab, in one round of queries rather than one per
  // render of the row — an empty tab should read as empty before it is
  // clicked.
  const [counts, holdCount] = await Promise.all([
    Promise.all(
      (Object.keys(VIEWS) as ViewKey[]).map(async (key) => [
        key,
        await Order.countDocuments(VIEWS[key].where),
      ]),
    ).then((rows) => Object.fromEntries(rows) as Record<ViewKey, number>),
    Reservation.countDocuments({ status: "ACTIVE" }),
  ]);

  const holds: any[] =
    current === "holds"
      ? await Reservation.find({ status: "ACTIVE" })
          .populate("artwork", "titleEn slugEn")
          .sort({ expiresAt: 1 })
          .limit(100)
          .lean()
      : [];

  const where =
    current === "holds"
      ? null
      : {
          ...VIEWS[current].where,
          // A status in the URL narrows whichever view is open, so a link
          // from the dashboard to one status keeps working.
          ...(status ? { status: status as OrderStatus } : {}),
          // Order number, buyer name or email: the three things somebody
          // has in front of them when they come looking for an order.
          ...(params.q
            ? {
                $and: [
                  {
                    $or: [
                      { orderNo: searchRegex(params.q) },
                      { guestEmail: searchRegex(params.q) },
                      { "shippingAddress.fullName": searchRegex(params.q) },
                      { trackingNo: searchRegex(params.q) },
                    ],
                  },
                ],
              }
            : {}),
        };

  const [orders, matching]: [any[], number] = where
    ? await Promise.all([
        Order.find(where)
          .populate("user", "email")
          .sort(sortSpec(params))
          .skip(params.skip)
          .limit(params.take)
          .lean(),
        Order.countDocuments(where),
      ])
    : [[], 0];

  return (
    <div>
      <h1 className="text-3xl text-ink mb-4">Orders</h1>

      <nav aria-label="Views" className="flex flex-wrap gap-x-5 gap-y-2 mb-6">
        {(Object.keys(VIEWS) as ViewKey[]).map((key) => (
          <ViewLink
            key={key}
            href={`/admin/orders?view=${key}`}
            label={VIEWS[key].label}
            count={counts[key]}
            active={current === key}
          />
        ))}
        <ViewLink
          href="/admin/orders?view=holds"
          label="Holds"
          count={holdCount}
          active={current === "holds"}
        />
      </nav>

      {current === "trash" && (
        <p className="border-l-2 border-accent bg-paper px-4 py-3 text-sm text-ink-muted mb-6">
          Trashed orders are hidden from the working lists and nothing else.
          They keep their number and their money, the buyer can still see
          them, and the artwork is still held or sold. To cancel an order and
          release the piece, open it and use the status change.
        </p>
      )}

      {current === "holds" ? (
        <HoldsTable holds={holds} />
      ) : orders.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">Nothing in this view.</p>
        </div>
      ) : (
        <>
          <ListToolbar
            params={params}
            placeholder="Order number, name or email"
            hidden={{ view, status }}
            exportHref="/api/admin/export?type=orders"
          />

          <div className="border border-line bg-paper overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <SortableHead
                    label="Order"
                    field="orderNo"
                    params={params}
                    basePath="/admin/orders"
                    search={search}
                  />
                  <th className="px-4 py-3 font-medium text-ink-muted">Customer</th>
                  <th className="px-4 py-3 font-medium text-ink-muted">Items</th>
                  <SortableHead
                    label="Total"
                    field="totalNpr"
                    params={params}
                    basePath="/admin/orders"
                    search={search}
                  />
                  <th className="px-4 py-3 font-medium text-ink-muted">Payment</th>
                  <SortableHead
                    label="Status"
                    field="status"
                    params={params}
                    basePath="/admin/orders"
                    search={search}
                  />
                  <SortableHead
                    label="Placed"
                    field="placedAt"
                    params={params}
                    basePath="/admin/orders"
                    search={search}
                  />
                  <th className="px-4 py-3 font-medium text-ink-muted">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o: any) => {
                  const id = String(o._id);
                  const trashed = Boolean(o.deletedAt);
                  return (
                    <tr key={id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/orders/${id}`}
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
                        NPR {Number(o.totalNpr).toLocaleString("en-IN")}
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
                      <td className="px-4 py-3 text-right">
                        {/* A form, not a link: it changes state, so it must
                            not be reachable by a prefetch. */}
                        <form action={trashOrderAction.bind(null, id, !trashed)}>
                          <button
                            type="submit"
                            className={`text-xs underline underline-offset-4 transition-colors ${
                              trashed
                                ? "text-ink-muted hover:text-ink"
                                : "text-ink-faint hover:text-danger"
                            }`}
                          >
                            {trashed ? "Restore" : "Trash"}
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pager
            params={params}
            total={matching}
            basePath="/admin/orders"
            search={search}
          />
        </>
      )}
    </div>
  );
}

function ViewLink({
  href,
  label,
  count,
  active,
}: {
  href: string;
  label: string;
  count: number;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`text-sm transition-colors ${
        active ? "text-ink border-b-2 border-ink pb-1" : "text-ink-muted hover:text-ink pb-1"
      }`}
    >
      {label}
      <span className="text-ink-faint tabular-nums"> ({count})</span>
    </Link>
  );
}

/**
 * Live reservations — a cart holding a piece right now.
 *
 * The nearest thing this data model has to a draft order, and shown as what
 * it is rather than dressed up as one. A hold expires on its own; the sweep
 * at /api/cron/sweep is what releases it, so a list of holds that never
 * shrinks means the scheduler is not running.
 */
function HoldsTable({ holds }: { holds: any[] }) {
  if (holds.length === 0) {
    return (
      <div className="border border-line bg-paper p-10 text-center">
        <p className="text-ink-muted">Nothing is being held right now.</p>
      </div>
    );
  }

  return (
    <div className="border border-line bg-paper overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="px-4 py-3 font-medium text-ink-muted">Artwork</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Cart</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Expires</th>
          </tr>
        </thead>
        <tbody>
          {holds.map((hold: any) => (
            <tr key={String(hold._id)} className="border-b border-line last:border-0">
              <td className="px-4 py-3 text-ink">
                {hold.artwork?.titleEn ?? "—"}
              </td>
              <td className="px-4 py-3 text-xs text-ink-faint font-mono">
                {String(hold.cartId).slice(0, 12)}…
              </td>
              <td className="px-4 py-3 text-xs text-ink-muted tabular-nums">
                {new Date(hold.expiresAt).toLocaleString("en-GB")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
