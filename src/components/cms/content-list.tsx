import Link from "next/link";
import type { ContentListRow } from "@/lib/cms/queries";
import type { ContentKind } from "@/lib/cms/actions";
import { StatusToggle } from "./status-toggle";

/**
 * The admin index for posts or pages.
 *
 * The public URL is shown for every row, including drafts, because the
 * first thing an editor wants to know is where the thing will live. A
 * draft's link is deliberately not clickable — it would 404, and a 404 in
 * your own admin looks like a bug rather than a status.
 */
export function ContentList({
  kind,
  rows,
  canDelete,
}: {
  kind: ContentKind;
  rows: ContentListRow[];
  canDelete: boolean;
}) {
  const label = kind === "post" ? "post" : "page";

  if (rows.length === 0) {
    return (
      <div className="border border-line p-12 text-center">
        <p className="text-ink-muted mb-4">No {label}s yet.</p>
        <Link
          href={`/admin/${kind}s/new`}
          className="bg-ink text-paper px-6 py-2.5 text-sm hover:bg-deep transition-colors"
        >
          Write the first one
        </Link>
      </div>
    );
  }

  const dates = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-line text-left">
          <th scope="col" className="py-2 font-normal text-ink-faint">
            Title
          </th>
          <th scope="col" className="py-2 font-normal text-ink-faint">
            URL
          </th>
          {kind === "post" && (
            <th scope="col" className="py-2 font-normal text-ink-faint">
              Tags
            </th>
          )}
          <th scope="col" className="py-2 font-normal text-ink-faint">
            Status
          </th>
          <th scope="col" className="py-2 font-normal text-ink-faint">
            Updated
          </th>
          <th scope="col" className="py-2 font-normal text-ink-faint sr-only">
            Actions
          </th>
        </tr>
      </thead>

      <tbody>
        {rows.map((row) => {
          const path = kind === "post" ? `/blog/${row.slug}` : `/${row.slug}`;
          const live = row.status === "PUBLISHED";

          return (
            <tr key={row.id} className="border-b border-line align-top">
              <td className="py-3 pr-4">
                <Link
                  href={`/admin/${kind}s/${row.id}`}
                  className="text-ink hover:underline underline-offset-4"
                >
                  {row.title}
                </Link>
              </td>

              <td className="py-3 pr-4">
                {live ? (
                  <a
                    href={path}
                    className="text-ink-muted hover:text-ink underline underline-offset-4 font-mono text-xs"
                  >
                    {path}
                  </a>
                ) : (
                  <span className="text-ink-faint font-mono text-xs">{path}</span>
                )}
              </td>

              {kind === "post" && (
                <td className="py-3 pr-4 text-ink-muted">
                  {row.tags.length ? row.tags.join(", ") : "—"}
                </td>
              )}

              <td className="py-3 pr-4">
                <span className={live ? "text-available" : "text-ink-faint"}>
                  {live ? "Published" : "Draft"}
                </span>
              </td>

              <td className="py-3 pr-4 text-ink-muted tabular-nums">
                {dates.format(row.updatedAt)}
              </td>

              <td className="py-3 text-right">
                <StatusToggle
                  kind={kind}
                  id={row.id}
                  published={live}
                  canDelete={canDelete}
                />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
