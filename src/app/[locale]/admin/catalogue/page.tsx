/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { connectDb, Artwork, Category, Place, Theme } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import {
  CatalogueTaxonomyManager,
  type CategoryRow,
  type PlaceRow,
  type ThemeRow,
} from "@/components/admin/catalogue-taxonomy-manager";
import type { TaxonomyKind } from "@/lib/admin/taxonomy-actions";

export const metadata = {
  title: "Categories, places & themes",
  robots: { index: false },
};

function resolveInitialTab(raw?: string): TaxonomyKind {
  if (raw === "place" || raw === "places") return "place";
  if (raw === "theme" || raw === "themes") return "theme";
  return "category";
}

export default async function AdminCataloguePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireRole("EDITOR");
  const { tab } = await searchParams;

  await connectDb();

  const [categories, places, themes, categoryCounts, placeCounts, themeCounts] =
    await Promise.all([
      Category.find().sort({ position: 1, nameEn: 1 }).lean(),
      Place.find().sort({ nameEn: 1 }).lean(),
      Theme.find().sort({ position: 1, nameEn: 1 }).lean(),
      Artwork.aggregate<{ _id: unknown; n: number }>([
        { $match: { deletedAt: null, category: { $ne: null } } },
        { $group: { _id: "$category", n: { $sum: 1 } } },
      ]),
      Artwork.aggregate<{ _id: unknown; n: number }>([
        { $match: { deletedAt: null, place: { $ne: null } } },
        { $group: { _id: "$place", n: { $sum: 1 } } },
      ]),
      Artwork.aggregate<{ _id: unknown; n: number }>([
        { $match: { deletedAt: null } },
        { $unwind: "$themes" },
        { $group: { _id: "$themes", n: { $sum: 1 } } },
      ]),
    ]);

  const catCountMap = new Map(categoryCounts.map((r) => [String(r._id), r.n]));
  const placeCountMap = new Map(placeCounts.map((r) => [String(r._id), r.n]));
  const themeCountMap = new Map(themeCounts.map((r) => [String(r._id), r.n]));

  const categoryRows: CategoryRow[] = (categories as any[]).map((c) => ({
    id: String(c._id),
    nameEn: c.nameEn,
    nameNe: c.nameNe ?? null,
    slugEn: c.slugEn,
    slugNe: c.slugNe,
    descriptionEn: c.descriptionEn ?? null,
    descriptionNe: c.descriptionNe ?? null,
    coverImageUrl: c.coverImageUrl ?? null,
    position: c.position ?? 0,
    artworkCount: catCountMap.get(String(c._id)) ?? 0,
  }));

  const placeRows: PlaceRow[] = (places as any[]).map((p) => ({
    id: String(p._id),
    nameEn: p.nameEn,
    nameNe: p.nameNe ?? null,
    slugEn: p.slugEn,
    slugNe: p.slugNe,
    province: p.province ?? null,
    district: p.district ?? null,
    descriptionEn: p.descriptionEn ?? null,
    descriptionNe: p.descriptionNe ?? null,
    artworkCount: placeCountMap.get(String(p._id)) ?? 0,
  }));

  const themeRows: ThemeRow[] = (themes as any[]).map((t) => ({
    id: String(t._id),
    nameEn: t.nameEn,
    nameNe: t.nameNe ?? null,
    slugEn: t.slugEn,
    slugNe: t.slugNe,
    descriptionEn: t.descriptionEn ?? null,
    descriptionNe: t.descriptionNe ?? null,
    position: t.position ?? 0,
    artworkCount: themeCountMap.get(String(t._id)) ?? 0,
  }));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl text-ink mb-1">
            Categories, places &amp; themes
          </h1>
          <p className="text-sm text-ink-muted">
            Organise artworks by category, Nepal place, and thematic subject.
          </p>
        </div>

        <Link
          href="/admin/artworks"
          className="border border-line px-4 py-2 text-sm text-ink-muted hover:border-ink hover:text-ink transition-colors"
        >
          ← Back to artworks
        </Link>
      </div>

      <CatalogueTaxonomyManager
        initialTab={resolveInitialTab(tab)}
        categories={categoryRows}
        places={placeRows}
        themes={themeRows}
      />
    </div>
  );
}

export const instant = false;
