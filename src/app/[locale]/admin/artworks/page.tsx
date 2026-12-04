/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { connectDb, Artwork } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import type { ArtworkStatus } from "@/lib/orders/types";

export const metadata = { title: "Artworks", robots: { index: false } };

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
  searchParams: Promise<{ status?: string; missing?: string; q?: string }>;
}) {
  await requireRole("TRANSLATOR");
  await connectDb();
  const { status, missing, q } = await searchParams;

  const artworks: any[] = await Artwork.find({
    deletedAt: null,
    ...(status ? { status: status as ArtworkStatus } : {}),
    ...(missing === "ne" ? { $or: [{ titleNe: null }, { storyNe: null }] } : {}),
    ...(q
      ? {
          $or: [
            { titleEn: { $regex: q, $options: "i" } },
            { titleNe: { $regex: q } },
          ],
        }
      : {}),
  })
    .populate("category", "nameEn")
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean();

  return (
    <div>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl text-ink mb-1">Artworks</h1>
          <p className="text-sm text-ink-muted">
            {artworks.length} shown
            {status ? ` · filtered by ${status.toLowerCase()}` : ""}
            {missing === "ne" ? " · missing Nepali" : ""}
          </p>
        </div>
        <Link
          href="/admin/artworks/new"
          className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors"
        >
          Add artwork
        </Link>
      </div>

      <form method="get" className="mb-6 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search titles in either language"
          aria-label="Search artworks"
          className="flex-1 max-w-md border border-line bg-paper px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="border border-line-strong px-4 py-2 text-sm hover:border-ink transition-colors"
        >
          Search
        </button>
      </form>

      {artworks.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">No artworks match this view.</p>
          <Link
            href="/admin/artworks/new"
            className="mt-4 inline-block text-sm text-ink underline underline-offset-4"
          >
            Add the first one
          </Link>
        </div>
      ) : (
        <div className="border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="px-4 py-3 font-medium text-ink-muted">Title</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Nepali</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Status</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Where</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Price</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Type</th>
                <th className="sr-only">Actions</th>
              </tr>
            </thead>
            <tbody>
              {artworks.map((a: any) => (
                <tr key={String(a._id)} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/artworks/${String(a._id)}`}
                      className="text-ink hover:underline underline-offset-4"
                    >
                      {a.titleEn}
                    </Link>
                    {a.category && (
                      <div className="text-xs text-ink-faint">
                        {a.category.nameEn}
                      </div>
                    )}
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
                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {formatPrice(a.priceNpr)}
                  </td>
                  <td className="px-4 py-3 text-ink-muted text-xs">{a.type}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/artworks/${String(a._id)}`}
                      className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
                    >
                      Edit
                    </Link>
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

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
