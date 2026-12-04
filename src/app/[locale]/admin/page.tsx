import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { getDashboard } from "@/lib/admin/dashboard";
import { describeTransport } from "@/lib/email/transport";
import { describeStorage } from "@/lib/media/storage";
import { STATUS_LABEL } from "@/lib/orders/state-machine";
import type { OrderStatus } from "@/lib/orders/types";

export const metadata = { title: "Dashboard", robots: { index: false } };

function npr(value: number): string {
  return `NPR ${value.toLocaleString("en-IN")}`;
}

/**
 * The dashboard.
 *
 * Ordered by what someone opening it needs: what is waiting, then what
 * to do next, then the numbers. A dashboard that leads with totals looks
 * impressive and tells nobody what to do this morning.
 *
 * Every "needs attention" tile links to the screen where the work is
 * done, and every tile disappears when the count is zero — a row of
 * reassuring zeroes trains people to stop reading the row.
 */
export default async function AdminDashboard() {
  const user = await requireRole("TRANSLATOR");
  const data = await getDashboard();

  const mail = describeTransport();
  const storage = describeStorage();

  const attention = [
    {
      label: "Orders awaiting payment",
      value: data.needsAttention.unpaidOrders,
      href: "/admin/orders",
      minimum: "ADMIN" as const,
    },
    {
      label: "Receipts to check",
      value: data.needsAttention.receiptsToCheck,
      href: "/admin/orders",
      minimum: "ADMIN" as const,
    },
    {
      label: "New enquiries",
      value: data.needsAttention.newEnquiries,
      href: "/admin/enquiries",
      minimum: "EDITOR" as const,
    },
    {
      label: "Artworks needing Nepali",
      value: data.needsAttention.needsNepali,
      href: "/admin/artworks?missing=ne",
      minimum: "TRANSLATOR" as const,
    },
    {
      label: "Artworks without a photograph",
      value: data.needsAttention.withoutPhotograph,
      href: "/admin/artworks",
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

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl text-ink mb-1">Dashboard</h1>
        <p className="text-sm text-ink-muted">
          Good to see you, {user.name.split(" ")[0]}.
        </p>
      </div>

      {/* Subsystems that fail silently. Mail especially: an unconfigured
          transport looks identical to a working one from inside the app,
          and nobody finds out until a buyer asks where their
          confirmation went. */}
      {(!mail.delivers || !storage.durable || data.email.abandoned > 0) && (
        <section className="space-y-2">
          {!mail.delivers && (
            <Notice tone="danger">
              <strong>No email is being delivered.</strong>{" "}
              {mail.name === "log"
                ? "Messages are written to the server log only."
                : `The "${mail.name}" transport is selected but not configured.`}{" "}
              Order confirmations and password resets are queued and will send
              once a transport is set — nothing is lost meanwhile.
            </Notice>
          )}
          {data.email.abandoned > 0 && (
            <Notice tone="danger">
              {data.email.abandoned} message
              {data.email.abandoned === 1 ? " has" : "s have"} been abandoned
              after repeated failures and will not be retried.
            </Notice>
          )}
          {!storage.durable && (
            <Notice tone="muted">
              Uploads are written to this server&rsquo;s own disk. Fine on a
              normal server; on a platform with an ephemeral filesystem they
              will not survive a deploy.
            </Notice>
          )}
        </section>
      )}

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

      {/* --- Quick actions --------------------------------------------- */}
      {rank[user.role] >= rank.EDITOR && (
        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Add something
          </h2>
          <div className="flex flex-wrap gap-3">
            <Action href="/admin/artworks/new">Add an artwork</Action>
            <Action href="/admin/posts/new">Write a blog post</Action>
            <Action href="/admin/pages/new">Create a page</Action>
          </div>
        </section>
      )}

      {/* --- Numbers ---------------------------------------------------- */}
      {rank[user.role] >= rank.ADMIN && (
        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Sales
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Confirmed revenue"
              value={npr(data.revenue.confirmedNpr)}
              hint="Payments actually received"
            />
            <Stat
              label="Last 30 days"
              value={npr(data.revenue.confirmedLast30Npr)}
            />
            <Stat
              label="Average order"
              value={
                data.revenue.averageOrderNpr > 0
                  ? npr(data.revenue.averageOrderNpr)
                  : "—"
              }
            />
            <Stat
              label="Orders"
              value={String(data.orders.total)}
              hint={`${data.orders.last30} in the last 30 days`}
            />
          </div>

          {data.orders.byStatus.length > 0 && (
            <div className="mt-4 border border-line bg-paper p-4">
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
                        <span className="text-ink-muted">
                          {STATUS_LABEL[row.status as OrderStatus] ?? row.status}
                        </span>
                        <span className="text-ink tabular-nums">
                          {row.count}
                        </span>
                      </div>
                      {/* A bar rather than a chart library: one dimension
                          of data does not justify a dependency. */}
                      <div
                        className="h-1 bg-paper-deep"
                        role="presentation"
                      >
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

      <section>
        <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
          Catalogue
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Artworks" value={String(data.catalogue.total)} />
          <Stat label="Available" value={String(data.catalogue.available)} />
          <Stat label="Reserved" value={String(data.catalogue.reserved)} />
          <Stat label="Sold" value={String(data.catalogue.sold)} />
          <Stat label="Drafts" value={String(data.catalogue.draft)} />
        </div>
      </section>

      {rank[user.role] >= rank.EDITOR && (
        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Content
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Blog posts"
              value={String(data.content.posts)}
              hint={`${data.content.publishedPosts} published`}
            />
            <Stat
              label="Pages"
              value={String(data.content.pages)}
              hint={`${data.content.publishedPages} published`}
            />
            <Stat
              label="Certificates"
              value={String(data.certificates.issued)}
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
                <th scope="col" className="py-2 px-3 font-normal text-ink-faint text-right">
                  Total
                </th>
                <th scope="col" className="py-2 px-3 font-normal text-ink-faint text-right">
                  Placed
                </th>
              </tr>
            </thead>
            <tbody>
              {data.recentOrders.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-0">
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

function Action({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="border border-line bg-paper px-5 py-2.5 text-sm text-ink hover:border-ink transition-colors"
    >
      {children}
    </Link>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "danger" | "muted";
  children: React.ReactNode;
}) {
  return (
    <p
      role="status"
      className={`border-l-2 bg-paper p-4 text-sm ${
        tone === "danger"
          ? "border-danger text-ink"
          : "border-line-strong text-ink-muted"
      }`}
    >
      {children}
    </p>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
