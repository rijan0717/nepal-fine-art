import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { getDashboard, isWindow, type Window } from "@/lib/admin/dashboard";
import { SalesChart } from "@/components/admin/sales-chart";
import { STATUS_LABEL } from "@/lib/orders/state-machine";
import type { OrderStatus } from "@/lib/orders/types";

export const metadata = { title: "Dashboard", robots: { index: false } };

function npr(value: number): string {
  return `NPR ${value.toLocaleString("en-IN")}`;
}

/**
 * The dashboard.
 *
 * What is waiting, then what sold, then what exists. A dashboard that
 * leads with totals looks impressive and tells nobody what to do this
 * morning.
 *
 * Two things that used to be here are not any more:
 *
 *   - The subsystem warnings ("no email is being delivered", "uploads are
 *     on local disk"). They are important and permanent, so repeating them
 *     above the numbers every day taught people to scroll past the top of
 *     their own dashboard. They live on Settings › System status now, with
 *     a dot in the header when something is wrong.
 *   - The "add something" buttons, which duplicated the sidebar, which
 *     duplicated the list pages. Creating something belongs on the list of
 *     the things it joins.
 *
 * Every tile links to the list it describes, FILTERED — "artworks without
 * a photograph" goes to exactly those artworks, not to the catalogue with
 * a suggestion to look. A tile is only shown when its count is above zero:
 * a row of reassuring zeroes trains people to stop reading the row.
 */
export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const user = await requireRole("TRANSLATOR");

  const { days } = await searchParams;
  const window: Window = isWindow(days) ? (Number(days) as Window) : 30;

  const data = await getDashboard(window);

  const attention = [
    {
      label: "Orders awaiting payment",
      value: data.needsAttention.unpaidOrders,
      href: "/admin/orders?view=attention",
      minimum: "ADMIN" as const,
    },
    {
      label: "Receipts to check",
      value: data.needsAttention.receiptsToCheck,
      href: "/admin/orders?view=attention",
      minimum: "ADMIN" as const,
    },
    {
      label: "Unread enquiries",
      value: data.needsAttention.newEnquiries,
      href: "/admin/enquiries",
      minimum: "EDITOR" as const,
    },
    {
      label: "Needing Nepali",
      value: data.needsAttention.needsNepali,
      href: "/admin/translations",
      minimum: "TRANSLATOR" as const,
    },
    {
      label: "Artworks without a photograph",
      value: data.needsAttention.withoutPhotograph,
      href: "/admin/artworks?missing=photo",
      minimum: "EDITOR" as const,
    },
    {
      label: "Prints running low",
      value: data.needsAttention.lowStockPrints,
      href: "/admin/artworks?missing=stock",
      minimum: "EDITOR" as const,
    },
    {
      label: "Draft posts",
      value: data.needsAttention.draftPosts,
      href: "/admin/posts",
      minimum: "EDITOR" as const,
    },
  ];

  const rank = { CUSTOMER: 0, TRANSLATOR: 1, EDITOR: 2, ADMIN: 3 };
  const waiting = attention.filter(
    (item) => item.value > 0 && rank[user.role] >= rank[item.minimum],
  );

  const dates = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
  });

  // The change against the window immediately before this one. Null when
  // there is nothing to compare against — "up 100%" from zero is a
  // sentence that means nothing.
  const previous = data.revenue.previousWindowNpr;
  const current = data.revenue.confirmedWindowNpr;
  const change =
    previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl text-ink mb-1">Dashboard</h1>
        <p className="text-sm text-ink-muted">
          Good to see you, {user.name.split(" ")[0]}.
        </p>
      </div>

      {/* --- What is waiting ------------------------------------------- */}
      <section>
        <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
          Needs attention
        </h2>

        {waiting.length === 0 ? (
          <p className="border border-line bg-paper p-5 text-sm text-ink-muted">
            Nothing is waiting. Every order, enquiry and translation is up to
            date.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="block border-l-2 border-accent bg-paper p-4 hover:border-ink transition-colors"
              >
                <div className="text-2xl text-ink tabular-nums">
                  {item.value}
                </div>
                <div className="mt-1 text-sm text-ink-muted">{item.label}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* --- Sales ------------------------------------------------------ */}
      {rank[user.role] >= rank.ADMIN && (
        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Sales
          </h2>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <SalesChart
              data={data.salesByDay}
              days={window}
              currentHref={(d) => `/admin?days=${d}`}
            />

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {/*
                ONE revenue figure, with a comparison. There used to be
                three cards — all time, last 30 days, average order —
                which on a gallery with a single confirmed order showed
                the same number three times.
              */}
              <div className="border border-line bg-paper p-4">
                <div className="text-xs uppercase tracking-wider text-ink-faint">
                  Confirmed · last {window} days
                </div>
                <div className="mt-2 text-2xl text-ink tabular-nums">
                  {npr(current)}
                </div>
                <div className="mt-1 text-xs text-ink-faint">
                  {change === null ? (
                    <>Nothing confirmed in the previous {window} days</>
                  ) : (
                    <>
                      <span
                        className={
                          change >= 0 ? "text-available" : "text-danger"
                        }
                      >
                        {change >= 0 ? "+" : ""}
                        {change}%
                      </span>{" "}
                      vs the previous {window} days ({npr(previous)})
                    </>
                  )}
                </div>
              </div>

              <Stat
                label="Received all time"
                value={npr(data.revenue.confirmedNpr)}
                hint={
                  data.revenue.averageOrderNpr > 0
                    ? `${npr(data.revenue.averageOrderNpr)} average`
                    : undefined
                }
              />
            </div>
          </div>

          {data.topArtworks.length > 0 && (
            <div className="mt-3 border border-line bg-paper p-4">
              <h3 className="text-xs uppercase tracking-wider text-ink-faint mb-3">
                Best sellers
              </h3>
              <ul className="space-y-2">
                {data.topArtworks.map((row) => (
                  <li
                    key={row.title}
                    className="flex items-baseline justify-between gap-4 text-sm"
                  >
                    <span className="text-ink-muted truncate">{row.title}</span>
                    <span className="text-ink tabular-nums shrink-0">
                      {row.count} · {npr(row.totalNpr)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.orders.byStatus.length > 0 && (
            <div className="mt-3 border border-line bg-paper p-4">
              <h3 className="text-xs uppercase tracking-wider text-ink-faint mb-3">
                Orders by status
              </h3>
              <ul className="space-y-2">
                {data.orders.byStatus.map((row) => {
                  const share =
                    data.orders.total > 0
                      ? (row.count / data.orders.total) * 100
                      : 0;
                  return (
                    <li key={row.status} className="text-sm">
                      <div className="flex justify-between gap-4 mb-1">
                        <Link
                          href={`/admin/orders?status=${row.status}`}
                          className="text-ink-muted hover:text-ink transition-colors"
                        >
                          {STATUS_LABEL[row.status as OrderStatus] ?? row.status}
                        </Link>
                        <span className="text-ink tabular-nums">
                          {row.count}
                        </span>
                      </div>
                      <div className="h-1 bg-paper-deep" role="presentation">
                        <div
                          className="h-full bg-ink"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* --- Catalogue --------------------------------------------------- */}
      <section>
        <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
          Catalogue
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <StatLink label="Artworks" value={data.catalogue.total} href="/admin/artworks" />
          <StatLink
            label="Available"
            value={data.catalogue.available}
            href="/admin/artworks?status=AVAILABLE"
          />
          <StatLink
            label="Reserved"
            value={data.catalogue.reserved}
            href="/admin/artworks?status=RESERVED"
          />
          <StatLink
            label="Sold"
            value={data.catalogue.sold}
            href="/admin/artworks?status=SOLD"
          />
          <StatLink
            label="Drafts"
            value={data.catalogue.draft}
            href="/admin/artworks?status=DRAFT"
          />
        </div>
      </section>

      {rank[user.role] >= rank.EDITOR && (
        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Content
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatLink
              label="Blog posts"
              value={data.content.posts}
              href="/admin/posts"
              hint={`${data.content.publishedPosts} published`}
            />
            <StatLink
              label="Pages"
              value={data.content.pages}
              href="/admin/pages"
              hint={`${data.content.publishedPages} published`}
            />
            <StatLink
              label="Certificates"
              value={data.certificates.issued}
              href="/admin/certificates"
              hint={
                data.certificates.withdrawn > 0
                  ? `${data.certificates.withdrawn} withdrawn`
                  : undefined
              }
            />
            <Stat
              label="Email queued"
              value={String(data.email.pending)}
              hint="Waiting for the next worker run"
            />
          </div>
        </section>
      )}

      {rank[user.role] >= rank.ADMIN && data.recentOrders.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint">
              Latest orders
            </h2>
            <Link
              href="/admin/orders"
              className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
            >
              All orders
            </Link>
          </div>

          <table className="w-full text-sm bg-paper border border-line">
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-2 px-3 font-normal text-ink-faint">
                  Order
                </th>
                <th scope="col" className="py-2 px-3 font-normal text-ink-faint">
                  Customer
                </th>
                <th scope="col" className="py-2 px-3 font-normal text-ink-faint">
                  Status
                </th>
                <th
                  scope="col"
                  className="py-2 px-3 font-normal text-ink-faint text-right"
                >
                  Total
                </th>
                <th
                  scope="col"
                  className="py-2 px-3 font-normal text-ink-faint text-right"
                >
                  Placed
                </th>
              </tr>
            </thead>
            <tbody>
              {data.recentOrders.map((order) => (
                <tr
                  key={order.id}
                  className="border-b border-line last:border-0"
                >
                  <td className="py-2 px-3">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="text-ink hover:underline underline-offset-4 tabular-nums"
                    >
                      {order.orderNo}
                    </Link>
                  </td>
                  <td className="py-2 px-3 text-ink-muted">{order.customer}</td>
                  <td className="py-2 px-3 text-ink-muted">
                    {STATUS_LABEL[order.status as OrderStatus] ?? order.status}
                  </td>
                  <td className="py-2 px-3 text-ink text-right tabular-nums">
                    {npr(order.totalNpr)}
                  </td>
                  <td className="py-2 px-3 text-ink-muted text-right tabular-nums">
                    {dates.format(order.placedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="border border-line bg-paper p-4">
      <div className="text-xs uppercase tracking-wider text-ink-faint">
        {label}
      </div>
      <div className="mt-2 text-2xl text-ink tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-faint">{hint}</div>}
    </div>
  );
}

/** A stat that is also the way into the list it counts. */
function StatLink({
  label,
  value,
  href,
  hint,
}: {
  label: string;
  value: number;
  href: string;
  hint?: string;
}) {
  return (
    <Link
      href={href}
      className="block border border-line bg-paper p-4 hover:border-ink-faint transition-colors"
    >
      <div className="text-xs uppercase tracking-wider text-ink-faint">
        {label}
      </div>
      <div className="mt-2 text-2xl text-ink tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-faint">{hint}</div>}
    </Link>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
