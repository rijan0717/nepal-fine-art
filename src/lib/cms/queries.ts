import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cmsDb } from "./prisma";
import { excerpt } from "./sanitise";

/**
 * Reads for the admin lists and the public pages.
 *
 * The public helpers filter on `status: "PUBLISHED"` in the query rather
 * than after fetching. A draft that is filtered out in the template is one
 * refactor away from being visible, and a draft going live early is the
 * failure this CMS most has to avoid.
 */

export type ContentListRow = {
  id: string;
  slug: string;
  title: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: Date | null;
  updatedAt: Date;
  tags: string[];
};

function parseJsonArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export type GalleryImage = { url: string; alt: string };

export function parseGallery(raw: string | null): GalleryImage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is GalleryImage =>
        typeof i === "object" && i !== null && typeof (i as GalleryImage).url === "string",
    );
  } catch {
    return [];
  }
}

export async function listPostsForAdmin(): Promise<ContentListRow[]> {
  const rows = await cmsDb.post.findMany({ orderBy: { updatedAt: "desc" } });
  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    status: p.status,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    tags: parseJsonArray(p.tagsJson),
  }));
}

export async function listPagesForAdmin(): Promise<ContentListRow[]> {
  const rows = await cmsDb.page.findMany({ orderBy: { updatedAt: "desc" } });
  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    status: p.status,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    tags: [],
  }));
}

export async function getPostForAdmin(id: string) {
  return cmsDb.post.findUnique({ where: { id } });
}

export async function getPageForAdmin(id: string) {
  return cmsDb.page.findUnique({ where: { id } });
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/**
 * One tag for all editorial content.
 *
 * The public reads below sit inside `"use cache"` because `cacheComponents`
 * is on: a prerendered route may not touch the database at request time, and
 * Prisma's own use of the clock is enough to fail the build. Caching them is
 * also what the rest of the app does — see `ARTWORKS_TAG` and `SETTINGS_TAG`.
 *
 * Posts and pages share a tag rather than holding one each. Saving either
 * changes the home page and the blog index together, and a second tag would
 * only be a second thing to forget in `actions.ts`.
 */
export const CMS_TAG = "cms";

export type PublicPost = {
  slug: string;
  title: string;
  featuredImage: string | null;
  gallery: GalleryImage[];
  body: string;
  excerpt: string;
  tags: string[];
  publishedAt: Date | null;
};

export async function listPublishedPosts(tag?: string): Promise<PublicPost[]> {
  "use cache";
  cacheTag(CMS_TAG);
  cacheLife("hours");

  const rows = await cmsDb.post.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 100,
  });

  const posts = rows.map((p) => ({
    slug: p.slug,
    title: p.title,
    featuredImage: p.featuredImage,
    gallery: parseGallery(p.galleryJson),
    body: p.body,
    excerpt: excerpt(p.body),
    tags: parseJsonArray(p.tagsJson),
    publishedAt: p.publishedAt,
  }));

  if (!tag) return posts;

  // Tag filtering happens here rather than in SQL: the tags are a JSON
  // string in SQLite, and a LIKE over it would match substrings — "art"
  // would find "martial". The lists are small enough that this is fine.
  const needle = tag.toLowerCase();
  return posts.filter((p) => p.tags.some((t) => t.toLowerCase() === needle));
}

export async function getPublishedPost(slug: string): Promise<PublicPost | null> {
  "use cache";
  cacheTag(CMS_TAG);
  cacheLife("hours");

  const p = await cmsDb.post.findFirst({ where: { slug, status: "PUBLISHED" } });
  if (!p) return null;

  return {
    slug: p.slug,
    title: p.title,
    featuredImage: p.featuredImage,
    gallery: parseGallery(p.galleryJson),
    body: p.body,
    excerpt: excerpt(p.body),
    tags: parseJsonArray(p.tagsJson),
    publishedAt: p.publishedAt,
  };
}

export type PublicPage = Omit<PublicPost, "tags">;

export async function getPublishedPage(slug: string): Promise<PublicPage | null> {
  "use cache";
  cacheTag(CMS_TAG);
  cacheLife("hours");

  const p = await cmsDb.page.findFirst({ where: { slug, status: "PUBLISHED" } });
  if (!p) return null;

  return {
    slug: p.slug,
    title: p.title,
    featuredImage: p.featuredImage,
    gallery: parseGallery(p.galleryJson),
    body: p.body,
    excerpt: excerpt(p.body),
    publishedAt: p.publishedAt,
  };
}

/** Every published slug, for the sitemap and for static generation. */
export async function listPublishedSlugs() {
  "use cache";
  cacheTag(CMS_TAG);
  cacheLife("hours");

  const [posts, pages] = await Promise.all([
    cmsDb.post.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
    }),
    cmsDb.page.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
    }),
  ]);
  return { posts, pages };
}

/** Distinct tags across published posts, for the blog's filter row. */
export async function listPublishedTags(): Promise<string[]> {
  "use cache";
  cacheTag(CMS_TAG);
  cacheLife("hours");

  const rows = await cmsDb.post.findMany({
    where: { status: "PUBLISHED" },
    select: { tagsJson: true },
  });

  const seen = new Map<string, string>();
  for (const row of rows) {
    for (const tag of parseJsonArray(row.tagsJson)) {
      const key = tag.toLowerCase();
      if (!seen.has(key)) seen.set(key, tag);
    }
  }

  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
