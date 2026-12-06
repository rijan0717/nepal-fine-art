import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  connectDb,
  Artwork,
  Category,
  Place,
  Theme,
} from "@/lib/db";
import type { Locale } from "@/i18n/routing";
import { localise, slugFor } from "@/lib/content/localise";
import { localePath } from "@/lib/seo/urls";
import { ARTWORKS_TAG, PUBLIC_WHERE } from "./queries";
import { escapeSearchRegex, scoreSearchMatch } from "./search-rank";

export type SearchArtworkHit = {
  id: string;
  title: string;
  href: string;
  medium: string | null;
  status: string;
  priceNpr: number | null;
  imageUrl: string | null;
  categoryName: string | null;
  placeName: string | null;
};

export type SearchTaxonomyHit = {
  id: string;
  label: string;
  href: string;
  kind: "category" | "theme" | "place";
  hint: string | null;
};

export type SearchResults = {
  query: string;
  totalMatches: number;
  artworks: SearchArtworkHit[];
  categories: SearchTaxonomyHit[];
  themes: SearchTaxonomyHit[];
  places: SearchTaxonomyHit[];
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function searchCatalogue(
  rawQuery: string,
  locale: Locale,
): Promise<SearchResults> {
  "use cache";
  cacheTag(ARTWORKS_TAG);
  cacheLife("minutes");

  const query = rawQuery.trim().slice(0, 80);
  if (!query) {
    return {
      query: "",
      totalMatches: 0,
      artworks: [],
      categories: [],
      themes: [],
      places: [],
    };
  }

  await connectDb();

  const like = { $regex: escapeSearchRegex(query), $options: "i" };

  const [matchedCategories, matchedThemes, matchedPlaces] = await Promise.all([
    Category.find({
      $or: [{ nameEn: like }, { nameNe: like }],
    })
      .select("_id nameEn nameNe slugEn slugNe")
      .lean(),
    Theme.find({
      $or: [{ nameEn: like }, { nameNe: like }],
    })
      .select("_id nameEn nameNe slugEn slugNe")
      .lean(),
    Place.find({
      $or: [
        { nameEn: like },
        { nameNe: like },
        { district: like },
        { province: like },
      ],
    })
      .select("_id nameEn nameNe slugEn slugNe district province")
      .lean(),
  ]);

  const categoryIds = matchedCategories.map((c: any) => c._id);
  const themeIds = matchedThemes.map((t: any) => t._id);
  const placeIds = matchedPlaces.map((p: any) => p._id);

  const artworkOr: Record<string, unknown>[] = [
    { titleEn: like },
    { titleNe: like },
    { mediumEn: like },
    { mediumNe: like },
    { storyEn: like },
    { storyNe: like },
  ];
  if (categoryIds.length > 0) artworkOr.push({ category: { $in: categoryIds } });
  if (themeIds.length > 0) artworkOr.push({ themes: { $in: themeIds } });
  if (placeIds.length > 0) artworkOr.push({ place: { $in: placeIds } });

  const artworkWhere = { ...PUBLIC_WHERE, $or: artworkOr };

  const [candidateArtworks, totalArtworkMatches] = await Promise.all([
    Artwork.find(artworkWhere)
      .select(
        "titleEn titleNe slugEn slugNe mediumEn mediumNe status priceNpr images category place themes publishedAt",
      )
      .populate("category", "nameEn nameNe")
      .populate("place", "nameEn nameNe")
      .populate("themes", "nameEn nameNe")
      .sort({ publishedAt: -1 })
      .limit(30)
      .lean(),
    Artwork.countDocuments(artworkWhere),
  ]);

  const rankedArtworks = (candidateArtworks as any[])
    .map((doc) => {
      const title = localise(doc, "title", locale).value;
      const medium = doc.mediumEn || doc.mediumNe
        ? localise(doc, "medium", locale).value
        : null;
      const categoryName = doc.category
        ? localise(doc.category, "name", locale).value
        : null;
      const placeName = doc.place
        ? localise(doc.place, "name", locale).value
        : null;
      const themeNames = ((doc.themes as any[]) ?? [])
        .filter((t) => t && typeof t === "object")
        .map((t) => localise(t, "name", locale).value)
        .join(" ");

      const score = scoreSearchMatch(query, [
        title,
        doc.titleEn,
        doc.titleNe,
        categoryName,
        placeName,
        themeNames,
        medium,
      ]);

      return {
        score,
        item: {
          id: String(doc._id),
          title,
          href: localePath(locale, {
            pathname: "/artworks/[slug]",
            params: { slug: slugFor(doc, locale) },
          }),
          medium,
          status: doc.status as string,
          priceNpr: typeof doc.priceNpr === "number" ? doc.priceNpr : null,
          imageUrl: (doc.images?.[0]?.thumbUrl || doc.images?.[0]?.url) ?? null,
          categoryName,
          placeName,
        } satisfies SearchArtworkHit,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((entry) => entry.item);

  const categories = (matchedCategories as any[])
    .map((c) => {
      const label = localise(c, "name", locale).value;
      return {
        score: scoreSearchMatch(query, [label, c.nameEn, c.nameNe]),
        item: {
          id: String(c._id),
          label,
          href: localePath(locale, {
            pathname: "/artworks",
            query: { category: slugFor(c, locale) },
          }),
          kind: "category" as const,
          hint: locale === "ne" ? "वर्ग" : "Category",
        },
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.item);

  const themes = (matchedThemes as any[])
    .map((t) => {
      const label = localise(t, "name", locale).value;
      return {
        score: scoreSearchMatch(query, [label, t.nameEn, t.nameNe]),
        item: {
          id: String(t._id),
          label,
          href: localePath(locale, {
            pathname: "/artworks",
            query: { theme: slugFor(t, locale) },
          }),
          kind: "theme" as const,
          hint: locale === "ne" ? "विषय" : "Collection",
        },
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.item);

  const places = (matchedPlaces as any[])
    .map((p) => {
      const label = localise(p, "name", locale).value;
      return {
        score: scoreSearchMatch(query, [
          label,
          p.nameEn,
          p.nameNe,
          p.district,
          p.province,
        ]),
        item: {
          id: String(p._id),
          label,
          href: localePath(locale, {
            pathname: "/places/[slug]",
            params: { slug: slugFor(p, locale) },
          }),
          kind: "place" as const,
          hint: [p.district, p.province].filter(Boolean).join(", ") || null,
        },
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.item);

  return {
    query,
    totalMatches:
      totalArtworkMatches + categories.length + themes.length + places.length,
    artworks: rankedArtworks,
    categories,
    themes,
    places,
  };
}
