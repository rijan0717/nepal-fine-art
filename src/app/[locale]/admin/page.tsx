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

const ORDER_BADGE: Record<string, string> = {
  PLACED: "bg-amber-50 text-amber-800 border-amber-200",
  AWAITING_PAYMENT: "bg-amber-50 text-amber-800 border-amber-200",
  PAYMENT_CONFIRMED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CONFIRMED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  IN_PRODUCTION: "bg-indigo-50 text-indigo-800 border-indigo-200",
  SHIPPED: "bg-sky-50 text-sky-800 border-sky-200",
  DELIVERED: "bg-slate-100 text-slate-800 border-slate-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
};

/**
 * Optimised admin dashboard.
 *
 * Balances executive KPIs, an actionable "needs attention" queue, revenue
 * trends, catalogue/taxonomy health, and recent orders on a clean white canvas.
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
  const rank = { CUSTOMER: 0, TRANSLATOR: 1, EDITOR: 2, ADMIN: 3 };
  const isAdmin = rank[user.role] >= rank.ADMIN;
  const isEditor = rank[user.role] >= rank.EDITOR;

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

  const waiting = attention.filter(
    (item) => item.value > 0 && rank[user.role] >= rank[item.minimum],
  );

  const dates = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
  });

  const previous = data.revenue.previousWindowNpr;
  const current = data.revenue.confirmedWindowNpr;
  const change =
    previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;

  const catTotal = Math.max(data.catalogue.total, 1);
  const availablePct = Math.round((data.catalogue.available / catTotal) * 100);
  const reservedPct = Math.round((data.catalogue.reserved / catTotal) * 100);
  const soldPct = Math.round((data.catalogue.sold / catTotal) * 100);
  const draftPct = Math.max(0, 100 - availablePct - reservedPct - soldPct);

  return (
    <div className="space-y-8">
      {/* --- Header & Quick Actions -------------------------------------- */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1E2557]">
            Gallery Overview
          </span>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {window}-day performance alongside live catalogue and queue
            status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEditor && (
            <>
              <Link
                href="/admin/artworks/new"
                className="rounded-md bg-[#1E2557] px-4 py-2 text-xs font-semibold text-white hover:bg-[#171d45] transition-colors"
              >
                + New artwork
              </Link>
              <Link
                href="/admin/catalogue"
                className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
              >
                Categories, places &amp; themes
              </Link>
            </>
          )}
          {isAdmin && (
            <>
              <Link
                href="/admin/orders"
                className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
              >
                Orders
              </Link>
              <Link
                href="/admin/users/new"
                className="rounded-md border border-[#E2A23B] bg-[#E2A23B]/10 px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-[#E2A23B]/20 transition-colors"
              >
                + New user
              </Link>
            </>
          )}
        </div>
      </header>

      {/* --- Executive KPI Strip ----------------------------------------- */}
      {isAdmin ? (
        <section aria-label="Key metrics">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-200 border-t-4 border-t-[#1E2557] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Confirmed ({window}d)
                </span>
                {change !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      change >= 0
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {change >= 0 ? "+" : ""}
                    {change}%
                  </span>
                )}
              </div>
              <div className="mt-2.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {npr(current)}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {change === null
                  ? `No confirmed revenue in prior ${window}d`
                  : `vs ${npr(previous)} in prior ${window}d`}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 border-t-4 border-t-[#E2A23B] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                All-time confirmed
              </span>
              <div className="mt-2.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {npr(data.revenue.confirmedNpr)}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {data.revenue.averageOrderNpr > 0
                  ? `Average order ${npr(data.revenue.averageOrderNpr)}`
                  : "No confirmed payments recorded yet"}
              </p>
            </div>

            <Link
              href="/admin/orders"
              className="group rounded-lg border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-5 shadow-xs hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Orders ({window}d)
                </span>
                <span className="text-xs text-slate-400 group-hover:text-[#1E2557] transition-colors">
                  View →
                </span>
              </div>
              <div className="mt-2.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {data.orders.last30}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {data.orders.total} orders all time
              </p>
            </Link>

            <Link
              href="/admin/artworks?status=AVAILABLE"
              className="group rounded-lg border border-slate-200 border-t-4 border-t-sky-600 bg-white p-5 shadow-xs hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Available artworks
                </span>
                <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 tabular-nums">
                  {availablePct}% live
                </span>
              </div>
              <div className="mt-2.5 text-2xl font-semibold text-slate-900 tabular-nums">
                {data.catalogue.available}
                <span className="ml-1.5 text-sm font-normal text-slate-400">
                  / {data.catalogue.total}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {data.catalogue.sold} sold · {data.catalogue.draft} drafts
              </p>
            </Link>
          </div>
        </section>
      ) : (
        <section aria-label="Catalogue snapshot">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatLink
              label="Total artworks"
              value={data.catalogue.total}
              href="/admin/artworks"
            />
            <StatLink
              label="Available"
              value={data.catalogue.available}
              href="/admin/artworks?status=AVAILABLE"
            />
            <StatLink
              label="Sold archive"
              value={data.catalogue.sold}
              href="/admin/artworks?status=SOLD"
            />
            <StatLink
              label="Needing Nepali"
              value={data.needsAttention.needsNepali}
              href="/admin/translations"
            />
          </div>
        </section>
      )}

      {/* --- Action Queue (Needs Attention) ------------------------------- */}
      <section aria-label="Needs attention">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
              Needs attention
            </h2>
            {waiting.length > 0 ? (
              <span className="rounded-full bg-[#E2A23B] px-2 py-0.5 text-[11px] font-semibold text-slate-900 tabular-nums">
                {waiting.length} pending
              </span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                All clear
              </span>
            )}
          </div>
        </div>

        {waiting.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-5 py-4 text-sm text-emerald-900">
            Nothing is waiting. Every order, enquiry, artwork photo, and
            translation is up to date.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {waiting.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group flex items-center justify-between gap-4 rounded-lg border border-amber-200/90 border-l-4 border-l-[#E2A23B] bg-amber-50/35 p-4 hover:bg-amber-50/80 transition-colors"
              >
                <div>
                  <div className="text-2xl font-semibold text-slate-900 tabular-nums">
                    {item.value}
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-slate-600">
                    {item.label}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="text-sm font-medium text-slate-400 group-hover:text-[#1E2557] group-hover:translate-x-0.5 transition-all"
                >
                  →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* --- Revenue Chart & Order Pipeline (ADMIN) ----------------------- */}
      {isAdmin && (
        <section aria-label="Sales analytics">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
            <SalesChart
              data={data.salesByDay}
              days={window}
              currentHref={(d) => `/admin?days=${d}`}
            />

            <div className="space-y-5">
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                    Orders by status
                  </h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {data.orders.total} total
                  </span>
                </div>

                {data.orders.byStatus.length === 0 ? (
                  <p className="text-sm text-slate-500">No orders placed yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {data.orders.byStatus.map((row) => {
                      const share =
                        data.orders.total > 0
                          ? Math.round((row.count / data.orders.total) * 100)
                          : 0;
                      return (
                        <li key={row.status} className="text-xs">
                          <div className="flex items-center justify-between gap-3 mb-1.5">
                            <Link
                              href={`/admin/orders?status=${row.status}`}
                              className="font-medium text-slate-700 hover:text-[#1E2557] transition-colors"
                            >
                              {STATUS_LABEL[row.status as OrderStatus] ??
                                row.status}
                            </Link>
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {row.count}{" "}
                              <span className="font-normal text-slate-400">
                                ({share}%)
                              </span>
                            </span>
                          </div>
                          <div
                            className="h-1.5 rounded-full bg-slate-100 overflow-hidden"
                            role="presentation"
                          >
                            <div
                              className="h-full rounded-full bg-[#1E2557]"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {data.topArtworks.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500 mb-3.5">
                    Best sellers
                  </h3>
                  <ul className="divide-y divide-slate-100">
                    {data.topArtworks.map((row, idx) => (
                      <li
                        key={row.title}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1E2557]/10 text-[11px] font-semibold text-[#1E2557] tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="truncate font-medium text-slate-700">
                            {row.title}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">
                          {row.count} · {npr(row.totalNpr)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* --- Catalogue Health & Content/Operations ------------------------ */}
      <section aria-label="Catalogue and operations">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                    Catalogue breakdown
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 tabular-nums">
                    {data.catalogue.total} artworks across{" "}
                    {data.catalogue.categories} categories
                  </p>
                </div>
                <Link
                  href="/admin/artworks"
                  className="text-xs font-medium text-[#1E2557] hover:underline underline-offset-4"
                >
                  Open catalogue →
                </Link>
              </div>

              {/* Multi-segment inventory health bar */}
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={`Available ${availablePct}%, Reserved ${reservedPct}%, Sold ${soldPct}%, Drafts ${draftPct}%`}
              >
                {availablePct > 0 && (
                  <div
                    className="bg-emerald-500"
                    style={{ width: `${availablePct}%` }}
                  />
                )}
                {reservedPct > 0 && (
                  <div
                    className="bg-[#E2A23B]"
                    style={{ width: `${reservedPct}%` }}
                  />
                )}
                {soldPct > 0 && (
                  <div
                    className="bg-[#1E2557]"
                    style={{ width: `${soldPct}%` }}
                  />
                )}
                {draftPct > 0 && (
                  <div
                    className="bg-slate-300"
                    style={{ width: `${draftPct}%` }}
                  />
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <CatalogueChip
                  label="Available"
                  value={data.catalogue.available}
                  dotClass="bg-emerald-500"
                  href="/admin/artworks?status=AVAILABLE"
                />
                <CatalogueChip
                  label="Reserved"
                  value={data.catalogue.reserved}
                  dotClass="bg-[#E2A23B]"
                  href="/admin/artworks?status=RESERVED"
                />
                <CatalogueChip
                  label="Sold"
                  value={data.catalogue.sold}
                  dotClass="bg-[#1E2557]"
                  href="/admin/artworks?status=SOLD"
                />
                <CatalogueChip
                  label="Drafts"
                  value={data.catalogue.draft}
                  dotClass="bg-slate-400"
                  href="/admin/artworks?status=DRAFT"
                />
              </div>
            </div>

            {isEditor && (
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-500">
                  Taxonomy shortcuts
                </span>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link
                    href="/admin/catalogue?tab=category"
                    className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-[#1E2557] hover:text-[#1E2557] transition-colors"
                  >
                    Categories ({data.catalogue.categories})
                  </Link>
                  <Link
                    href="/admin/catalogue?tab=place"
                    className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-[#1E2557] hover:text-[#1E2557] transition-colors"
                  >
                    Places ({data.catalogue.places})
                  </Link>
                  <Link
                    href="/admin/catalogue?tab=theme"
                    className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-[#1E2557] hover:text-[#1E2557] transition-colors"
                  >
                    Themes ({data.catalogue.themes})
                  </Link>
                </div>
              </div>
            )}
          </div>

          {isEditor && (
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500 mb-4">
                Content &amp; operations
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <StatLink
                  label="Blog posts"
                  value={data.content.posts}
                  href="/admin/posts"
                  hint={`${data.content.publishedPosts} published`}
                />
                <StatLink
                  label="Static pages"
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
                      : "Active authenticity records"
                  }
                />
                {isAdmin ? (
                  <StatLink
                    label="User accounts"
                    value={data.usersTotal}
                    href="/admin/users"
                    hint="Manage roles & admins"
                  />
                ) : (
                  <Stat
                    label="Email queued"
                    value={String(data.email.pending)}
                    hint="Waiting for next worker run"
                  />
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-2">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      data.email.abandoned > 0
                        ? "bg-rose-500"
                        : data.email.pending > 0
                          ? "bg-[#E2A23B]"
                          : "bg-emerald-500"
                    }`}
                  />
                  Email outbox: {data.email.pending} queued
                  {data.email.abandoned > 0
                    ? ` · ${data.email.abandoned} failed`
                    : ""}
                </span>
                {isAdmin && (
                  <Link
                    href="/admin/settings"
                    className="font-medium text-[#1E2557] hover:underline underline-offset-4"
                  >
                    System status →
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* --- Latest Orders Table (ADMIN) ---------------------------------- */}
      {isAdmin && data.recentOrders.length > 0 && (
        <section aria-label="Latest orders">
          <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                Latest orders
              </h2>
              <Link
                href="/admin/orders"
                className="text-xs font-medium text-[#1E2557] hover:underline underline-offset-4"
              >
                All orders →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase tracking-wider text-slate-500">
                    <th scope="col" className="py-2.5 px-5 font-medium">
                      Order
                    </th>
                    <th scope="col" className="py-2.5 px-4 font-medium">
                      Customer
                    </th>
                    <th scope="col" className="py-2.5 px-4 font-medium">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-4 font-medium text-right"
                    >
                      Total
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-5 font-medium text-right"
                    >
                      Placed
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-5">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-medium text-[#1E2557] hover:underline underline-offset-4 tabular-nums"
                        >
                          {order.orderNo}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {order.customer}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            ORDER_BADGE[order.status] ??
                            "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {STATUS_LABEL[order.status as OrderStatus] ??
                            order.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-900 font-medium text-right tabular-nums">
                        {npr(order.totalNpr)}
                      </td>
                      <td className="py-3 px-5 text-slate-500 text-right tabular-nums">
                        {dates.format(order.placedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function CatalogueChip({
  label,
  value,
  dotClass,
  href,
}: {
  label: string;
  value: number;
  dotClass: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-md border border-slate-200 bg-slate-50/50 p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
    >
      <div className="flex items-center gap-1.5 text-xs text-slate-500">
        <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} />
        <span>{label}</span>
      </div>
      <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
        {value}
      </div>
    </Link>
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
    <div className="rounded-md border border-slate-200 bg-slate-50/40 p-3.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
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
      className="block rounded-md border border-slate-200 bg-slate-50/40 p-3.5 hover:border-[#1E2557]/40 hover:bg-white transition-colors"
    >
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </Link>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
