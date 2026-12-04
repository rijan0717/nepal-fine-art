import type { SortOrder } from "mongoose";

/**
 * The query string shared by every admin list.
 *
 * One parser rather than four, because the lists only feel like one tool
 * if `?page=2&sort=title&dir=asc` means the same thing on all of them —
 * and because the alternative is each page inventing its own bounds and
 * one of them forgetting to cap `take`.
 *
 * Everything here is defensive. These values arrive from a URL anybody can
 * edit: `page=-5`, `take=100000` and `sort=__proto__` are all a request
 * away, so the page is clamped, the size is fixed by the server, and the
 * sort key is checked against an allowlist supplied by the caller.
 */

export const PAGE_SIZE = 25;

/** Bounded so a crafted URL cannot ask for the whole collection. */
const MAX_PAGE = 400;

export type ListParams = {
  page: number;
  /** Zero-based offset, derived — no page arithmetic at the call sites. */
  skip: number;
  take: number;
  sort: string;
  dir: "asc" | "desc";
  q: string;
};

export function parseListParams(
  search: Record<string, string | undefined>,
  options: { sortKeys: readonly string[]; defaultSort: string },
): ListParams {
  const page = clampPage(search.page);
  const sort = options.sortKeys.includes(search.sort ?? "")
    ? (search.sort as string)
    : options.defaultSort;

  return {
    page,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    sort,
    dir: search.dir === "asc" ? "asc" : "desc",
    q: (search.q ?? "").trim().slice(0, 100),
  };
}

function clampPage(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(Math.trunc(n), 1), MAX_PAGE);
}

/** The Mongoose sort object, with a stable tiebreak. */
export function sortSpec(params: ListParams): Record<string, SortOrder> {
  const direction: SortOrder = params.dir === "asc" ? 1 : -1;
  // `_id` as a tiebreak so two records with the same title do not swap
  // places between page one and page two — the classic way a paginated
  // list shows one row twice and hides another entirely.
  return { [params.sort]: direction, _id: -1 };
}

/**
 * A URL for the same list with some parameters changed.
 *
 * Changing a filter or a sort always returns to page one: staying on page
 * seven of a list that now has two pages shows an empty table, which
 * reads as "nothing matches" rather than as "you are past the end".
 */
export function listHref(
  basePath: string,
  current: Record<string, string | undefined>,
  changes: Record<string, string | number | undefined>,
): string {
  const next = new URLSearchParams();

  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value === undefined || value === "" || value === null) continue;
    next.set(key, String(value));
  }

  if (!("page" in changes)) next.delete("page");
  if (next.get("page") === "1") next.delete("page");

  const query = next.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/** Escapes a search term before it reaches a regular expression: without
 *  this a "(" typed into the box throws and a "." matches everything. */
export function searchRegex(value: string): RegExp {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}
