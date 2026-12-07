import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listWaitlist, waitlistDemand } from "@/lib/admin/waitlist";
import {
  deleteWaitlistEntryAction,
  markWaitlistNotifiedAction,
} from "@/lib/admin/waitlist-actions";

export const metadata = { title: "Waitlist", robots: { index: false } };

const npr = (n: number) =>
  `NPR ${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

/**
 * Who is waiting, and for what.
 *
 * This data has been collected since the enquiry forms went in and
 * nothing read it. For a gallery where every original sells once, a
 * sold piece is not the end of a sale — it is the start of the next
 * one, and this is the list of people who said so.
 *
 * DEMAND FIRST, ADDRESSES SECOND. A flat list of emails does not tell
 * you that nine of them want the same theme. The summary at the top is
 * the thing worth acting on: it is a commission brief with the
 * audience already attached.
 */
export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  await requireRole("EDITOR");

  const { view } = await searchParams;
  const filter = view === "notified" ? "notified" : "waiting";

  const [entries, demand] = await Promise.all([
    listWaitlist(filter),
    waitlistDemand(),
  ]);

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">Waitlist</h1>
        <p className="text-sm text-ink-muted">
          People who asked to be told when comparable work is finished. Sold
          pieces stay on the site permanently, so these keep arriving long
          after a painting has gone.
        </p>
      </header>

      {demand.length > 0 && (
        <section className="mb-8 border border-line bg-paper p-5">
          <h2 className="text-xs uppercase tracking-[0.08em] text-ink-muted mb-3">
            Most wanted — still waiting
          </h2>
          <ul className="flex flex-wrap gap-2">
            {demand.map((row) => (
              <li
                key={`${row.kind}-${row.label}`}
                className="flex items-baseline gap-2 border border-line px-3 py-1.5 text-sm"
              >
                <span className="text-ink">{row.label}</span>
                <span className="text-xs text-ink-faint">{row.kind}</span>
                <span className="tabular-nums text-ink font-semibold">
                  {row.count}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-faint">
            Several people waiting on one theme is a commission worth starting,
            with the buyers already identified.
          </p>
        </section>
      )}

      <nav aria-label="Filter" className="flex gap-4 mb-6 text-sm">
        {(["waiting", "notified"] as const).map((value) => (
          <Link
            key={value}
            href={`/admin/waitlist?view=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={
              filter === value
                ? "text-ink border-b-2 border-ink pb-1"
                : "text-ink-muted hover:text-ink transition-colors pb-1"
            }
          >
            {value === "waiting" ? "Waiting" : "Contacted"}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
          Nobody here.
        </p>
      ) : (
        <div className="border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="px-4 py-3 font-medium text-ink-muted">Email</th>
                <th className="px-4 py-3 font-medium text-ink-muted">
                  Waiting for
                </th>
                <th className="px-4 py-3 font-medium text-ink-muted">Budget</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Joined</th>
                <th className="px-4 py-3 font-medium text-ink-muted text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    {/* A mailto, because the next action after reading
                        this row is almost always writing to them. */}
                    <a
                      href={`mailto:${row.email}`}
                      className="text-ink underline underline-offset-4 hover:text-deep"
                    >
                      {row.email}
                    </a>
                    <span className="block text-xs text-ink-faint">
                      {row.hasAccount ? "has an account" : "guest"}
                      {row.locale === "ne" ? " · Nepali" : ""}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    {row.artwork ? (
                      <>
                        <span className="text-ink">{row.artwork.title}</span>
                        <span className="block text-xs text-ink-faint">
                          piece · {row.artwork.status.toLowerCase()}
                        </span>
                      </>
                    ) : row.theme ? (
                      <>
                        <span className="text-ink">{row.theme.name}</span>
                        <span className="block text-xs text-ink-faint">theme</span>
                      </>
                    ) : (
                      <span className="text-ink-faint">anything</span>
                    )}
                  </td>

                  <td className="px-4 py-3 tabular-nums text-ink-muted">
                    {row.maxPriceNpr ? npr(row.maxPriceNpr) : "—"}
                  </td>

                  <td className="px-4 py-3 text-xs text-ink-faint">
                    <time dateTime={row.createdAt}>
                      {new Date(row.createdAt).toLocaleDateString("en-GB")}
                    </time>
                    {row.notifiedAt && (
                      <span className="block">
                        contacted{" "}
                        {new Date(row.notifiedAt).toLocaleDateString("en-GB")}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {/* Reversible: marking the wrong row is the
                          likeliest mistake here, and undoing it should
                          not need a database query. */}
                      <form action={markWaitlistNotifiedAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <input
                          type="hidden"
                          name="undo"
                          value={row.notifiedAt ? "1" : "0"}
                        />
                        <button
                          type="submit"
                          className="border border-line px-2.5 py-1 text-xs text-ink hover:border-ink transition-colors"
                        >
                          {row.notifiedAt ? "Back to waiting" : "Mark contacted"}
                        </button>
                      </form>

                      <form action={deleteWaitlistEntryAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <button
                          type="submit"
                          title="Use this when someone asks to be removed"
                          className="border border-line px-2.5 py-1 text-xs text-danger hover:border-danger transition-colors"
                        >
                          Remove
                        </button>
                      </form>
                    </div>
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

export const instant = false;
