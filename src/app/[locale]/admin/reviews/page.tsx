import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listReviewsForAdmin } from "@/lib/reviews/queries";
import { deleteReviewAction, moderateReviewAction } from "@/lib/reviews/actions";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import {
  explainAuto,
  PLACEMENT_LABELS,
  type ReviewPlacement,
  type ReviewStatus,
} from "@/lib/reviews/placement";

export const metadata = { title: "Reviews" };

/**
 * Moderating reviews, and deciding where each one is shown.
 *
 * MOST ROWS ARRIVE ALREADY DECIDED. Four and five stars publish to the
 * home page and the product page on submission; three to the product
 * page; anything lower is held here. This screen exists for the two
 * cases automation cannot handle — the held ones, which need reading,
 * and the published ones an editor wants to move or take down.
 *
 * The placement control is a plain `<select>` in a form that posts to a
 * server action. No JavaScript is required to moderate, which matters
 * for a screen whose whole job is deciding what the public sees.
 */
export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("EDITOR");

  const { status } = await searchParams;
  const filter: ReviewStatus =
    status === "APPROVED" || status === "REJECTED" ? status : "PENDING";

  const rows = await listReviewsForAdmin(filter);

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">Reviews</h1>
        <p className="text-sm text-ink-muted">
          Four stars and above publish to the home page and the product page
          on their own; three stars to the product page. Anything lower waits
          here. Nothing is deleted automatically — a critical review is held
          to be read, not filtered out.
        </p>
      </header>

      <nav aria-label="Filter" className="flex gap-4 mb-6 text-sm">
        {(["PENDING", "APPROVED", "REJECTED"] as const).map((value) => (
          <Link
            key={value}
            href={`/admin/reviews?status=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={
              filter === value
                ? "text-ink border-b-2 border-ink pb-1"
                : "text-ink-muted hover:text-ink transition-colors pb-1"
            }
          >
            {value[0] + value.slice(1).toLowerCase()}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
          Nothing here.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="border border-line bg-paper p-5">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-ink tabular-nums">
                  {"★".repeat(row.rating)}
                  <span className="text-ink-faint">
                    {"★".repeat(5 - row.rating)}
                  </span>
                </p>
                <p className="text-sm text-ink">{row.author}</p>
                {row.artwork && (
                  <p className="text-sm text-ink-muted">
                    on <span className="text-ink">{row.artwork.title}</span>
                  </p>
                )}
                <time
                  dateTime={row.createdAt}
                  className="text-xs text-ink-faint ml-auto"
                >
                  {new Date(row.createdAt).toLocaleDateString("en-GB")}
                </time>
              </div>

              {row.body && (
                <p className="mt-3 text-sm text-ink-muted whitespace-pre-line">
                  {row.body}
                </p>
              )}

              <p className="mt-3 text-xs text-ink-faint">
                {explainAuto(row.rating)}
              </p>

              {/* Removal sits apart from moderation on purpose: holding a
                  review and destroying it are different decisions. */}
              <div className="mt-4 border-t border-line pt-3">
                <ConfirmDelete
                  action={deleteReviewAction.bind(null, row.id)}
                  label="Delete this review"
                  question="Delete this review permanently?"
                />
              </div>

              <form
                action={moderateReviewAction}
                className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4"
              >
                <input type="hidden" name="reviewId" value={row.id} />

                <div>
                  <label
                    htmlFor={`status-${row.id}`}
                    className="block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5"
                  >
                    Status
                  </label>
                  <select
                    id={`status-${row.id}`}
                    name="status"
                    defaultValue={row.status}
                    className="border border-line bg-paper px-3 py-2 text-sm text-ink"
                  >
                    <option value="APPROVED">Approved</option>
                    <option value="PENDING">Held</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`placement-${row.id}`}
                    className="block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5"
                  >
                    Show on
                  </label>
                  <select
                    id={`placement-${row.id}`}
                    name="placement"
                    defaultValue={row.placement}
                    className="border border-line bg-paper px-3 py-2 text-sm text-ink"
                  >
                    {(
                      Object.keys(PLACEMENT_LABELS) as ReviewPlacement[]
                    ).map((value) => (
                      <option key={value} value={value}>
                        {PLACEMENT_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors"
                >
                  Save
                </button>

                {/* Said once per row rather than once per page: the two
                    controls above can be set to disagree, and this is
                    where someone is looking when they do it. */}
                <p className="text-xs text-ink-faint">
                  Anything not approved is shown nowhere, whatever the
                  placement says.
                </p>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Reads the moderation queue straight from the database, uncached, so it
// is rendered per request rather than prerendered — the same as every
// other admin list.
export const instant = false;
