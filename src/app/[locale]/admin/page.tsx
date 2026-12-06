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
 * The studio desk.
 *
 * Designed as an understated gallery ledger rather than a noisy analytics
 * template: quiet serif figures, hairline dividers, and only the numbers
 * someone opening the gallery in the morning can act on.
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
      label: "Receipts to verify",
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
      label: "Works needing Nepali",
      value: data.needsAttention.needsNepali,
      href: "/admin/translations",
      minimum: "TRANSLATOR" as const,
    },
    {
      label: "Artworks missing photographs",
      value: data.needsAttention.withoutPhotograph,
      href: "/admin/artworks?missing=photo",
      minimum: "EDITOR" as const,
    },
    {
      label: "Prints low in stock",
      value: data.needsAttention.lowStockPrints,
      href: "/admin/artworks?missing=stock",
      minimum: "EDITOR" as const,
    },
    {
      label: "Draft journal posts",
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
    <div className="space-y-10 max-w-6xl">
      {/* --- Studio Header ------------------------------------------------ */}
      <header className="flex flex-col gap-5 border-b border-stone-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs text-stone-400">Studio desk · {window}-day view</p>
          <h1 className="mt-1 font-display text-3xl text-stone-900">
            Good to see you, {user.name.split(" ")[0]}.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {isEditor && (
            <>
              <Link
                href="/admin/artworks/new"
                className="bg-[#1E2557] text-white px-4 py-2 font-medium hover:bg-[#171d45] transition-colors"
              >
                + New artwork
              </Link>
              <Link
                href="/admin/catalogue"
                className="border border-stone-300 bg-white px-3.5 py-2 text-stone-700 hover:border-stone-900 hover:text-stone-900 transition-colors"
              >
                Categories, places &amp; themes
              </Link>
            </>
          )}
          {isAdmin && (
            <Link
              href="/admin/users/new"
              className="border border-stone-300 bg-white px-3.5 py-2 text-stone-700 hover:border-stone-900 hover:text-stone-900 transition-colors"
            >
              + New user
            </Link>
          )}
        </div>
      </header>

      {/* --- Key Figures -------------------------------------------------- */}
      {isAdmin ? (
        <section aria-label="Studio numbers">
          <div className="grid border border-stone-200 bg-white sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
            <div className="p-5">
              <div className="text-xs uppercase tracking-[0.1em] text-stone-500">
                Confirmed · {window} days
              </div>
              <div className="mt-2 font-display text-2xl text-stone-900 tabular-nums">
                {npr(current)}
              </div>
              <p className="mt-1.5 text-xs text-stone-500">
                {change === null ? (
                  <span>Nothing confirmed in prior {window}d</span>
                ) : (
                  <span>
                    <span
                      className={
                        change >= 0 ? "text-emerald-700" : "text-rose-700"
                      }
                    >
                      {change >= 0 ? "+" : ""}
                      {change}%
                    </span>{" "}
                    against {npr(previous)}
                  </span>
                )}
              </p>
            </div>

            <div className="p-5">
              <div className="text-xs uppercase tracking-[0.1em] text-stone-500">
                Received all time
              </div>
              <div className="mt-2 font-display text-2xl text-stone-900 tabular-nums">
                {npr(data.revenue.confirmedNpr)}
              </div>
              <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                {data.revenue.averageOrderNpr > 0
                  ? `${npr(data.revenue.averageOrderNpr)} per order on average`
                  : "No confirmed payments yet"}
              </p>
            </div>

            <Link
              href="/admin/orders"
              className="block p-5 hover:bg-stone-50/70 transition-colors"
            >
              <div className="text-xs uppercase tracking-[0.1em] text-stone-500">
                Orders · {window} days
              </div>
              <div className="mt-2 font-display text-2xl text-stone-900 tabular-nums">
                {data.orders.last30}
              </div>
              <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                {data.orders.total} orders recorded
              </p>
            </Link>

            <Link
              href="/admin/artworks?status=AVAILABLE"
              className="block p-5 hover:bg-stone-50/70 transition-colors"
            >
              <div className="text-xs uppercase tracking-[0.1em] text-stone-500">
                Available to collect
              </div>
              <div className="mt-2 font-display text-2xl text-stone-900 tabular-nums">
                {data.catalogue.available}{" "}
                <span className="font-body text-sm text-stone-400">
                  of {data.catalogue.total}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                {data.catalogue.sold} sold · {data.catalogue.draft} in draft
              </p>
            </Link>
          </div>
        </section>
      ) : (
        <section aria-label="Catalogue snapshot">
          <div className="grid border border-stone-200 bg-white sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
            <LedgerCell
              label="Total works"
              value={data.catalogue.total}
              href="/admin/artworks"
            />
            <LedgerCell
              label="Available"
              value={data.catalogue.available}
              href="/admin/artworks?status=AVAILABLE"
            />
            <LedgerCell
              label="Sold archive"
              value={data.catalogue.sold}
              href="/admin/artworks?status=SOLD"
            />
            <LedgerCell
              label="Needing Nepali"
              value={data.needsAttention.needsNepali}
              href="/admin/translations"
            />
          </div>
        </section>
      )}

      {/* --- Waiting on the Desk ------------------------------------------ */}
      <section aria-label="Waiting on the desk">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-xs uppercase tracking-[0.12em] text-stone-500">
            Waiting on the desk
          </h2>
          {waiting.length > 0 && (
            <span className="text-xs text-stone-400 tabular-nums">
              {waiting.length} {waiting.length === 1 ? "task" : "tasks"}
            </span>
          )}
        </div>

        {waiting.length === 0 ? (
          <p className="border border-stone-200 bg-white px-5 py-4 text-sm text-stone-600">
            The desk is clear — orders, enquiries, photos, and translations are
            all current.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group flex items-baseline justify-between gap-4 border border-stone-200 border-l-2 border-l-[#E2A23B] bg-white px-4 py-3.5 hover:border-stone-400 transition-colors"
              >
                <span className="text-sm text-stone-700 group-hover:text-stone-900">
                  {item.label}
                </span>
                <span className="font-display text-xl text-stone-900 tabular-nums shrink-0">
                  {item.value}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* --- Sales Ledger ------------------------------------------------- */}
      {isAdmin && (
        <section aria-label="Sales ledger">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] items-start">
            <SalesChart
              data={data.salesByDay}
              days={window}
              currentHref={(d) => `/admin?days=${d}`}
            />

            <div className="space-y-6">
              <div className="border border-stone-200 bg-white p-5">
                <div className="flex items-baseline justify-between mb-4">
                  <h3 className="text-xs uppercase tracking-[0.12em] text-stone-500">
                    Orders by stage
                  </h3>
                  <span className="text-xs text-stone-400 tabular-nums">
                    {data.orders.total} total
                  </span>
                </div>

                {data.orders.byStatus.length === 0 ? (
                  <p className="text-sm text-stone-500">No orders yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {data.orders.byStatus.map((row) => {
                      const share =
                        data.orders.total > 0
                          ? Math.round((row.count / data.orders.total) * 100)
                          : 0;
                      return (
                        <li key={row.status} className="text-xs">
                          <div className="flex justify-between gap-3 mb-1">
                            <Link
                              href={`/admin/orders?status=${row.status}`}
                              className="text-stone-700 hover:text-[#1E2557] transition-colors"
                            >
                              {STATUS_LABEL[row.status as OrderStatus] ??
                                row.status}
                            </Link>
                            <span className="text-stone-900 tabular-nums">
                              {row.count}
                            </span>
                          </div>
                          <div
                            className="h-1 bg-stone-100"
                            role="presentation"
                          >
                            <div
                              className="h-full bg-[#1E2557]"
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
                <div className="border border-stone-200 bg-white p-5">
                  <h3 className="text-xs uppercase tracking-[0.12em] text-stone-500 mb-3">
                    Most collected
                  </h3>
                  <ul className="divide-y divide-stone-100">
                    {data.topArtworks.map((row, idx) => (
                      <li
                        key={row.title}
                        className="py-2 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3 text-sm"
                      >
                        <span className="truncate text-stone-700">
                          <span className="mr-2 text-xs text-stone-400 tabular-nums">
                            0{idx + 1}.
                          </span>
                          {row.title}
                        </span>
                        <span className="shrink-0 text-xs text-stone-900 tabular-nums">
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

      {/* --- The Wall & Writing Desk -------------------------------------- */}
      <section aria-label="Catalogue and writing">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="border border-stone-200 bg-white p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-baseline justify-between gap-3 mb-4">
                <h2 className="text-xs uppercase tracking-[0.12em] text-stone-500">
                  The collection
                </h2>
                <Link
                  href="/admin/artworks"
                  className="text-xs text-stone-600 underline underline-offset-4 hover:text-stone-900"
                >
                  All works
                </Link>
              </div>

              <div
                className="flex h-1.5 w-full overflow-hidden bg-stone-100"
                role="img"
                aria-label={`Available ${availablePct}%, Reserved ${reservedPct}%, Sold ${soldPct}%, Drafts ${draftPct}%`}
              >
                {availablePct > 0 && (
                  <div
                    className="bg-emerald-600"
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
                    className="bg-stone-300"
                    style={{ width: `${draftPct}%` }}
                  />
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <CollectionStat
                  label="Available"
                  value={data.catalogue.available}
                  dotClass="bg-emerald-600"
                  href="/admin/artworks?status=AVAILABLE"
                />
                <CollectionStat
                  label="Reserved"
                  value={data.catalogue.reserved}
                  dotClass="bg-[#E2A23B]"
                  href="/admin/artworks?status=RESERVED"
                />
                <CollectionStat
                  label="Sold"
                  value={data.catalogue.sold}
                  dotClass="bg-[#1E2557]"
                  href="/admin/artworks?status=SOLD"
                />
                <CollectionStat
                  label="Drafts"
                  value={data.catalogue.draft}
                  dotClass="bg-stone-400"
                  href="/admin/artworks?status=DRAFT"
                />
              </div>
            </div>

            {isEditor && (
              <div className="mt-6 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-stone-400">Catalogue taxonomy</span>
                <div className="flex flex-wrap gap-4">
                  <Link
                    href="/admin/catalogue?tab=category"
                    className="text-stone-700 hover:text-[#1E2557] underline underline-offset-4"
                  >
                    Categories ({data.catalogue.categories})
                  </Link>
                  <Link
                    href="/admin/catalogue?tab=place"
                    className="text-stone-700 hover:text-[#1E2557] underline underline-offset-4"
                  >
                    Places ({data.catalogue.places})
                  </Link>
                  <Link
                    href="/admin/catalogue?tab=theme"
                    className="text-stone-700 hover:text-[#1E2557] underline underline-offset-4"
                  >
                    Themes ({data.catalogue.themes})
                  </Link>
                </div>
              </div>
            )}
          </div>

          {isEditor && (
            <div className="border border-stone-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-xs uppercase tracking-[0.12em] text-stone-500 mb-4">
                  Writing, certificates &amp; accounts
                </h2>

                <dl className="divide-y divide-stone-100 text-sm">
                  <div className="py-2.5 flex items-baseline justify-between gap-4">
                    <dt>
                      <Link
                        href="/admin/posts"
                        className="text-stone-700 hover:text-stone-900"
                      >
                        Journal essays
                      </Link>
                    </dt>
                    <dd className="tabular-nums text-stone-900">
                      {data.content.publishedPosts} published{" "}
                      <span className="text-stone-400">
                        / {data.content.posts}
                      </span>
                    </dd>
                  </div>

                  <div className="py-2.5 flex items-baseline justify-between gap-4">
                    <dt>
                      <Link
                        href="/admin/pages"
                        className="text-stone-700 hover:text-stone-900"
                      >
                        Gallery pages
                      </Link>
                    </dt>
                    <dd className="tabular-nums text-stone-900">
                      {data.content.publishedPages} published{" "}
                      <span className="text-stone-400">
                        / {data.content.pages}
                      </span>
                    </dd>
                  </div>

                  <div className="py-2.5 flex items-baseline justify-between gap-4">
                    <dt>
                      <Link
                        href="/admin/certificates"
                        className="text-stone-700 hover:text-stone-900"
                      >
                        Authenticity certificates
                      </Link>
                    </dt>
                    <dd className="tabular-nums text-stone-900">
                      {data.certificates.issued} issued
                      {data.certificates.withdrawn > 0 && (
                        <span className="text-stone-400">
                          {" "}
                          · {data.certificates.withdrawn} withdrawn
                        </span>
                      )}
                    </dd>
                  </div>

                  {isAdmin && (
                    <div className="py-2.5 flex items-baseline justify-between gap-4">
                      <dt>
                        <Link
                          href="/admin/users"
                          className="text-stone-700 hover:text-stone-900"
                        >
                          Registered accounts
                        </Link>
                      </dt>
                      <dd className="tabular-nums text-stone-900">
                        {data.usersTotal}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <div className="mt-5 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                <span>
                  Email queue: {data.email.pending} pending
                  {data.email.abandoned > 0
                    ? ` · ${data.email.abandoned} failed`
                    : ""}
                </span>
                {isAdmin && (
                  <Link
                    href="/admin/settings"
                    className="text-stone-700 underline underline-offset-4 hover:text-stone-900"
                  >
                    System status
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* --- Recent Orders Ledger ----------------------------------------- */}
      {isAdmin && data.recentOrders.length > 0 && (
        <section aria-label="Latest orders">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-xs uppercase tracking-[0.12em] text-stone-500">
              Latest orders
            </h2>
            <Link
              href="/admin/orders"
              className="text-xs text-stone-600 underline underline-offset-4 hover:text-stone-900"
            >
              All orders
            </Link>
          </div>

          <div className="border border-stone-200 bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs text-stone-400">
                  <th scope="col" className="py-2.5 px-4 font-normal">
                    Order
                  </th>
                  <th scope="col" className="py-2.5 px-4 font-normal">
                    Collector
                  </th>
                  <th scope="col" className="py-2.5 px-4 font-normal">
                    Stage
                  </th>
                  <th
                    scope="col"
                    className="py-2.5 px-4 font-normal text-right"
                  >
                    Amount
                  </th>
                  <th
                    scope="col"
                    className="py-2.5 px-4 font-normal text-right"
                  >
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-stone-50/70 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-medium text-[#1E2557] hover:underline underline-offset-4 tabular-nums"
                      >
                        {order.orderNo}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4 text-stone-700">
                      {order.customer}
                    </td>
                    <td className="py-2.5 px-4 text-stone-600">
                      {STATUS_LABEL[order.status as OrderStatus] ??
                        order.status}
                    </td>
                    <td className="py-2.5 px-4 text-stone-900 text-right tabular-nums">
                      {npr(order.totalNpr)}
                    </td>
                    <td className="py-2.5 px-4 text-stone-500 text-right tabular-nums">
                      {dates.format(order.placedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function CollectionStat({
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
      className="group block border-t border-stone-100 pt-3 hover:border-stone-400 transition-colors"
    >
      <div className="flex items-center gap-1.5 text-xs text-stone-500">
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${dotClass}`} />
        <span>{label}</span>
      </div>
      <div className="mt-1 font-display text-xl text-stone-900 tabular-nums">
        {value}
      </div>
    </Link>
  );
}

function LedgerCell({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="block p-5 hover:bg-stone-50/70 transition-colors"
    >
      <div className="text-xs uppercase tracking-[0.1em] text-stone-500">
        {label}
      </div>
      <div className="mt-2 font-display text-2xl text-stone-900 tabular-nums">
        {value}
      </div>
    </Link>
  );
}

export const instant = false;
