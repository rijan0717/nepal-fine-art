import Link from "next/link";
import { listHref, PAGE_SIZE, type ListParams } from "@/lib/admin/list-params";

/**
 * The furniture every admin list shares: a sortable column head, a pager
 * and an empty state.
 *
 * Server components with no JavaScript at all. Sorting and paging are
 * links, which means the state lives in the URL — so a filtered, sorted
 * page can be bookmarked, sent to a colleague, and survives a reload.
 * That is also what "remember the user's filters" turns out to mean in
 * practice: the browser's own history remembers them.
 */

export function SortableHead({
  label,
  field,
  params,
  basePath,
  search,
  align = "left",
}: {
  label: string;
  /** The field this column sorts by; must be in the page's allowlist. */
  field: string;
  params: ListParams;
  basePath: string;
  search: Record<string, string | undefined>;
  align?: "left" | "right";
}) {
  const active = params.sort === field;
  // Clicking the active column flips it; clicking another starts it
  // descending, which is what people expect from a date or a total and
  // does no harm on a title.
  const nextDir = active && params.dir === "desc" ? "asc" : "desc";

  return (
    <th
      scope="col"
      // `aria-sort` is what tells a screen reader this table is sorted and
      // which way — the arrow glyph alone says nothing.
      aria-sort={active ? (params.dir === "asc" ? "ascending" : "descending") : "none"}
      className={`px-4 py-3 font-medium text-ink-muted ${align === "right" ? "text-right" : "text-left"}`}
    >
      <Link
        href={listHref(basePath, search, { sort: field, dir: nextDir })}
        className="inline-flex items-center gap-1 hover:text-ink transition-colors"
      >
        {label}
        <span aria-hidden="true" className="text-xs">
          {active ? (params.dir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </Link>
    </th>
  );
}

export function Pager({
  params,
  total,
  basePath,
  search,
}: {
  params: ListParams;
  total: number;
  basePath: string;
  search: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : params.skip + 1;
  const to = Math.min(params.skip + PAGE_SIZE, total);

  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-ink-muted tabular-nums">
        {from}–{to} of {total}
      </p>

      {pages > 1 && (
        <div className="flex items-center gap-3">
          {params.page > 1 ? (
            <Link
              href={listHref(basePath, search, { page: params.page - 1 })}
              className="border border-line px-3 py-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors"
            >
              Previous
            </Link>
          ) : (
            // Rendered as plain text rather than a disabled link: there is
            // nowhere to go, and a link that goes nowhere is worse than no
            // link.
            <span className="px-3 py-1.5 text-ink-faint">Previous</span>
          )}

          <span className="text-ink-muted tabular-nums">
            {params.page} / {pages}
          </span>

          {params.page < pages ? (
            <Link
              href={listHref(basePath, search, { page: params.page + 1 })}
              className="border border-line px-3 py-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors"
            >
              Next
            </Link>
          ) : (
            <span className="px-3 py-1.5 text-ink-faint">Next</span>
          )}
        </div>
      )}
    </nav>
  );
}

/**
 * Nothing to show.
 *
 * Distinguishes "this filter matches nothing" from "there is nothing at
 * all", because the first wants the filter cleared and the second wants
 * something created — and offering "create one" to somebody who has
 * fifty records behind a filter is how an admin feels broken.
 */
export function EmptyState({
  filtered,
  basePath,
  createHref,
  createLabel,
  noun,
}: {
  filtered: boolean;
  basePath: string;
  createHref?: string;
  createLabel?: string;
  noun: string;
}) {
  return (
    <div className="border border-line bg-paper p-10 text-center">
      <p className="text-ink-muted">
        {filtered ? `No ${noun} match this view.` : `No ${noun} yet.`}
      </p>

      {filtered ? (
        <Link
          href={basePath}
          className="mt-4 inline-block text-sm text-ink underline underline-offset-4"
        >
          Clear the filters
        </Link>
      ) : (
        createHref && (
          <Link
            href={createHref}
            className="mt-4 inline-block text-sm text-ink underline underline-offset-4"
          >
            {createLabel}
          </Link>
        )
      )}
    </div>
  );
}

/** Search and an export link, in the one bar above a table. */
export function ListToolbar({
  params,
  placeholder,
  hidden,
  exportHref,
  children,
}: {
  params: ListParams;
  placeholder: string;
  /** Filter values to carry through the search form as hidden fields —
   *  otherwise searching silently clears whatever filter was applied. */
  hidden?: Record<string, string | undefined>;
  exportHref?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <form method="get" className="flex gap-2">
        {Object.entries(hidden ?? {}).map(([key, value]) =>
          value ? (
            <input key={key} type="hidden" name={key} value={value} />
          ) : null,
        )}
        <input
          type="search"
          name="q"
          defaultValue={params.q}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-64 border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
        <button
          type="submit"
          className="border border-line-strong px-4 py-2 text-sm hover:border-ink transition-colors"
        >
          Search
        </button>
      </form>

      {children}

      {exportHref && (
        <a
          href={exportHref}
          // A plain anchor, not next/link: this is a file download, and
          // the client router would try to render the CSV as a page.
          download
          className="ml-auto text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
        >
          Export CSV
        </a>
      )}
    </div>
  );
}
