/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { connectDb, Artwork } from "@/lib/db";
import { requireRole, hasRole } from "@/lib/auth/guards";
import {
  listHref,
  parseListParams,
  searchRegex,
  sortSpec,
} from "@/lib/admin/list-params";
import { bulkArtworkAction } from "@/lib/admin/bulk-actions";
import { BulkBar, SelectAll } from "@/components/admin/bulk-bar";
import {
  EmptyState,
  ListToolbar,
  Pager,
  SortableHead,
} from "@/components/admin/list-chrome";
import type { ArtworkStatus } from "@/lib/orders/types";

export const metadata = { title: "Artworks", robots: { index: false } };

const BASE = "/admin/artworks";

/** Sortable columns, as an allowlist: these strings reach a Mongo sort,
 *  and a sort key taken straight from a URL is a field name an outsider
 *  chose. */
const SORT_KEYS = [
  "updatedAt",
  "titleEn",
  "status",
  "priceNpr",
  "publishedAt",
  "year",
] as const;

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: "text-available border-available",
  SOLD: "text-sold border-line-strong",
  RESERVED: "text-accent-ink border-accent",
  DRAFT: "text-ink-faint border-line",
  ARCHIVED: "text-ink-faint border-line",
};

function formatPrice(value: unknown): string {
  if (value === null || value === undefined) return "On request";
  return `NPR ${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export default async function AdminArtworksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireRole("TRANSLATOR");
  await connectDb();

  const search = await searchParams;
  const { status, missing } = search;
  const params = parseListParams(search, {
    sortKeys: SORT_KEYS,
    defaultSort: "updatedAt",
  });

  const where: Record<string, any> = {
    deletedAt: null,
    ...(status ? { status: status as ArtworkStatus } : {}),
    ...(missing === "ne" ? { $or: [{ titleNe: null }, { storyNe: null }] } : {}),
    // A piece with no photograph is invisible on the storefront, so the
    // dashboard links straight here rather than to the whole catalogue.
    ...(missing === "photo" ? { "images.0": { $exists: false } } : {}),
    ...(missing === "stock"
      ? {
          type: "PRINT",
          status: { $nin: ["DRAFT", "ARCHIVED"] },
          quantity: { $lte: 2 },
        }
      : {}),
    ...(params.q
      ? {
          $or: [
            { titleEn: searchRegex(params.q) },
            { titleNe: searchRegex(params.q) },
            { slugEn: searchRegex(params.q) },
          ],
        }
      : {}),
  };

  // The count and the page in parallel: the pager needs the total, and
  // waiting for one before starting the other doubles the latency of
  // every list in the admin.
  const [artworks, total] = await Promise.all([
    Artwork.find(where)
      .select("titleEn titleNe slugEn status physicalLocation priceNpr type images updatedAt")
      .populate("category", "nameEn")
      .sort(sortSpec(params))
      .skip(params.skip)
      .limit(params.take)
      .lean(),
    Artwork.countDocuments(where),
  ]);

  const filtered = Boolean(status || missing || params.q);
  const canEdit = hasRole(user, "EDITOR");

  return (
    <div>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl text-ink mb-1">Artworks</h1>
          <p className="text-sm text-ink-muted">
            {total} total
            {status ? ` · ${status.toLowerCase()}` : ""}
            {missing === "ne" ? " · missing Nepali" : ""}
            {missing === "photo" ? " · no photograph" : ""}
            {missing === "stock" ? " · low stock" : ""}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/catalogue"
              className="border border-line bg-paper px-4 py-2.5 text-sm text-ink hover:border-ink transition-colors"
            >
              Categories, places &amp; themes
            </Link>
            <Link
              href="/admin/artworks/new"
              className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors"
            >
              + New artwork
            </Link>
          </div>
        )}
      </div>

      {/* The filters the dashboard links into, as visible controls too —
          otherwise arriving from a card leaves somebody in a filtered list
          with no way to see that it is filtered, or to clear it. */}
      <nav
        aria-label="Filters"
        className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-sm"
      >
        {[
          { href: BASE, label: "All", on: !status && !missing },
          { href: `${BASE}?status=AVAILABLE`, label: "Available", on: status === "AVAILABLE" },
          { href: `${BASE}?status=SOLD`, label: "Sold", on: status === "SOLD" },
          { href: `${BASE}?status=DRAFT`, label: "Drafts", on: status === "DRAFT" },
          { href: `${BASE}?missing=photo`, label: "No photograph", on: missing === "photo" },
          { href: `${BASE}?missing=ne`, label: "Missing Nepali", on: missing === "ne" },
          { href: `${BASE}?missing=stock`, label: "Low stock", on: missing === "stock" },
        ].map((filter) => (
          <Link
            key={filter.href}
            href={filter.href}
            aria-current={filter.on ? "page" : undefined}
            className={
              filter.on
                ? "text-ink border-b-2 border-ink pb-1"
                : "text-ink-muted hover:text-ink transition-colors pb-1"
            }
          >
            {filter.label}
          </Link>
        ))}
      </nav>

      <ListToolbar
        params={params}
        placeholder="Search titles in either language"
        hidden={{ status, missing }}
        exportHref={
          user.role === "ADMIN" ? "/api/admin/export?type=artworks" : undefined
        }
      />

      {artworks.length === 0 ? (
        <EmptyState
          noun="artworks"
          filtered={filtered}
          basePath={BASE}
          createHref={canEdit ? "/admin/artworks/new" : undefined}
          createLabel="Add the first one"
        />
      ) : (
        <>
          <BulkBar
            noun="artwork"
            action={bulkArtworkAction}
            options={[
              { value: "publish", label: "Publish" },
              { value: "hide", label: "Hide" },
              { value: "sold", label: "Mark sold" },
              // ADMIN only, and the action refuses it for anybody else as
              // well — this just stops offering what will be refused.
              ...(user.role === "ADMIN"
                ? [{ value: "archive", label: "Archive", danger: true }]
                : []),
            ]}
          >
            <div className="border border-line bg-paper overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    {canEdit && (
                      <th scope="col" className="px-4 py-3 w-10">
                        <SelectAll />
                      </th>
                    )}
                    <SortableHead
                      label="Title"
                      field="titleEn"
                      params={params}
                      basePath={BASE}
                      search={search}
                    />
                    <th scope="col" className="px-4 py-3 font-medium text-ink-muted">
                      Nepali
                    </th>
                    <SortableHead
                      label="Status"
                      field="status"
                      params={params}
                      basePath={BASE}
                      search={search}
                    />
                    <th scope="col" className="px-4 py-3 font-medium text-ink-muted">
                      Where
                    </th>
                    <SortableHead
                      label="Price"
                      field="priceNpr"
                      params={params}
                      basePath={BASE}
                      search={search}
                      align="right"
                    />
                    <SortableHead
                      label="Updated"
                      field="updatedAt"
                      params={params}
                      basePath={BASE}
                      search={search}
                      align="right"
                    />
                  </tr>
                </thead>
                <tbody>
                  {artworks.map((a: any) => {
                    const id = String(a._id);
                    return (
                      <tr key={id} className="border-b border-line last:border-0">
                        {canEdit && (
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              name="ids"
                              value={id}
                              aria-label={`Select ${a.titleEn}`}
                            />
                          </td>
                        )}

                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/artworks/${id}`}
                            className="text-ink hover:underline underline-offset-4"
                          >
                            {a.titleEn}
                          </Link>
                          <div className="text-xs text-ink-faint">
                            {a.category?.nameEn}
                            {a.images?.length === 0 && (
                              <span className="text-accent-ink">
                                {a.category?.nameEn ? " · " : ""}No photograph
                              </span>
                            )}
                          </div>
                          {/*
                            The page a buyer gets, drafts included.

                            A new tab, deliberately: previewing is
                            something you do WHILE working on a record,
                            and sending the editor away from a half-read
                            list to come back by the back button is how
                            the feature stops being used. See the route
                            for why it is by id.
                          */}
                          <Link
                            href={`/preview/artworks/${id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-block text-xs text-ink-muted underline underline-offset-4 hover:text-ink"
                          >
                            Preview
                            <span className="sr-only"> {a.titleEn} as a visitor sees it</span>
                          </Link>
                        </td>

                        <td className="px-4 py-3" lang="ne">
                          {a.titleNe ?? (
                            <span lang="en" className="text-xs text-accent-ink">
                              Not translated
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`text-xs border px-2 py-1 ${STATUS_STYLES[a.status] ?? ""}`}
                          >
                            {a.status}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-ink-muted text-xs">
                          {a.physicalLocation}
                        </td>

                        <td className="px-4 py-3 text-ink text-right tabular-nums">
                          {formatPrice(a.priceNpr)}
                        </td>

                        <td className="px-4 py-3 text-ink-faint text-right text-xs tabular-nums">
                          {new Date(a.updatedAt).toLocaleDateString("en-GB")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </BulkBar>

          <Pager
            params={params}
            total={total}
            basePath={BASE}
            search={search}
          />
        </>
      )}

      <p className="mt-6 text-xs text-ink-faint">
        Sorted by {params.sort === "titleEn" ? "title" : params.sort},{" "}
        {params.dir === "asc" ? "ascending" : "descending"}.{" "}
        <Link
          href={listHref(BASE, search, { sort: undefined, dir: undefined })}
          className="underline underline-offset-4 hover:text-ink"
        >
          Reset the order
        </Link>
      </p>
    </div>
  );
}

export const instant = false;
