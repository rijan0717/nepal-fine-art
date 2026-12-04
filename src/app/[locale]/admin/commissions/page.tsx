import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listCommissionWorksForAdmin } from "@/lib/commissions/queries";

export const metadata = { title: "Commissions", robots: { index: false } };

/**
 * The commissioned-work portfolio, in the admin.
 *
 * Unpublished pieces are listed with the published ones rather than behind
 * a filter: a commission usually sits in draft while the photographs are
 * taken, and a draft that is out of sight is a draft that never ships.
 */
export default async function AdminCommissionsPage() {
  await requireRole("EDITOR");
  const works = await listCommissionWorksForAdmin();

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl text-ink mb-1">Commissions</h1>
          <p className="text-sm text-ink-muted">
            Work made to order. Shown on the public commissions page as proof
            the artist takes them.
          </p>
        </div>
        <Link
          href="/admin/commissions/new"
          className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors"
        >
          + New commission
        </Link>
      </div>

      {works.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">Nothing recorded yet.</p>
        </div>
      ) : (
        <div className="border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="px-4 py-3 font-medium text-ink-muted">Title</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Client</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Year</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Photos</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Nepali</th>
                <th className="px-4 py-3 font-medium text-ink-muted">State</th>
              </tr>
            </thead>
            <tbody>
              {works.map((work) => (
                <tr key={work.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/commissions/${work.id}`}
                      className="text-ink hover:underline underline-offset-4"
                    >
                      {work.titleEn}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {work.clientCreditEn ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {work.year ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {work.images.length}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {work.titleNe ? (
                      <span className="text-ink-muted">yes</span>
                    ) : (
                      <span className="text-accent-ink">needs Nepali</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {work.published ? (
                      <span className="text-available">Published</span>
                    ) : (
                      <span className="text-ink-faint">Draft</span>
                    )}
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
