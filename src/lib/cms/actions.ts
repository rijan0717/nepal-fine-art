"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { cmsDb } from "./prisma";
import { CMS_TAG } from "./queries";
import { sanitiseBody } from "./sanitise";
import { isReservedSlug, parseTags, slugify } from "./slug";

/**
 * CRUD for posts and pages.
 *
 * Posts and pages differ in two fields — tags and the public URL — so they
 * share everything here rather than being written twice. `kind` selects the
 * table; the rest is identical.
 *
 * Every action re-checks the role. A server action is a public HTTP
 * endpoint: the admin layout that rendered the form is not in the request
 * path when the action runs, so a guard there protects the page and
 * nothing else.
 */

export type ContentKind = "post" | "page";

export type CmsState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const baseSchema = z.object({
  title: z.string().trim().min(1, "A title is required").max(200),
  slug: z.string().trim().max(80).optional(),
  featuredImage: z.string().trim().max(500).optional(),
  // JSON array of { url, alt } assembled by the gallery field.
  galleryJson: z.string().trim().max(20_000).optional(),
  body: z.string().max(400_000).default(""),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  tags: z.string().trim().max(600).optional(),
});

function readForm(formData: FormData) {
  return baseSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug") || undefined,
    featuredImage: formData.get("featuredImage") || undefined,
    galleryJson: formData.get("galleryJson") || undefined,
    body: formData.get("body") ?? "",
    status: formData.get("status") || "DRAFT",
    tags: formData.get("tags") || undefined,
  });
}

/**
 * Settles on a slug that is free.
 *
 * An editor-supplied slug is respected and a clash is reported, because
 * silently renaming what someone typed is worse than refusing it. An
 * auto-generated one is disambiguated with a suffix instead — nobody chose
 * it, so nobody is surprised when it changes.
 */
async function resolveSlug(
  kind: ContentKind,
  title: string,
  supplied: string | undefined,
  excludeId?: string,
): Promise<{ slug: string } | { error: string }> {
  const explicit = Boolean(supplied?.trim());
  const base = slugify(supplied?.trim() || title);

  if (!base) {
    return {
      error:
        "That title produced no usable slug — a Devanagari title needs a Latin slug typed in.",
    };
  }

  if (isReservedSlug(base)) {
    return { error: `"${base}" is reserved by the site. Choose another slug.` };
  }

  const exists = async (slug: string) => {
    const where = { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) };
    const found =
      kind === "post"
        ? await cmsDb.post.findFirst({ where, select: { id: true } })
        : await cmsDb.page.findFirst({ where, select: { id: true } });
    return Boolean(found);
  };

  if (!(await exists(base))) return { slug: base };

  if (explicit) {
    return { error: `The slug "${base}" is already taken.` };
  }

  for (let n = 2; n < 100; n += 1) {
    const candidate = `${base}-${n}`;
    if (!(await exists(candidate))) return { slug: candidate };
  }

  return { error: "Could not find a free slug. Type one in." };
}

/** Gallery images arrive as JSON from the client field. Anything that is
 *  not a list of plausible local URLs is dropped rather than trusted. */
function cleanGallery(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;

    const cleaned = parsed
      .filter(
        (item): item is { url: string; alt?: string } =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { url?: unknown }).url === "string",
      )
      .filter((item) => item.url.startsWith("/uploads/"))
      .slice(0, 40)
      .map((item) => ({
        url: item.url,
        alt: typeof item.alt === "string" ? item.alt.slice(0, 300) : "",
      }));

    return cleaned.length ? JSON.stringify(cleaned) : null;
  } catch {
    return null;
  }
}

function cleanImageUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  // Only files this application wrote. An arbitrary URL here would let an
  // editor point the featured image at a tracker on someone else's server.
  return raw.startsWith("/uploads/") ? raw : null;
}

export async function saveContentAction(
  kind: ContentKind,
  id: string | null,
  _prev: CmsState,
  formData: FormData,
): Promise<CmsState> {
  await requireRole("EDITOR");

  const parsed = readForm(formData);
  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;
  const slugResult = await resolveSlug(kind, data.title, data.slug, id ?? undefined);
  if ("error" in slugResult) {
    return { error: slugResult.error, fieldErrors: { slug: [slugResult.error] } };
  }

  const body = sanitiseBody(data.body);
  const status = data.status;

  const common = {
    title: data.title,
    slug: slugResult.slug,
    featuredImage: cleanImageUrl(data.featuredImage),
    galleryJson: cleanGallery(data.galleryJson),
    body,
    status,
  };

  let savedSlug = slugResult.slug;

  if (kind === "post") {
    const tags = JSON.stringify(parseTags(data.tags ?? ""));
    if (id) {
      const existing = await cmsDb.post.findUnique({
        where: { id },
        select: { publishedAt: true },
      });
      if (!existing) return { error: "That post no longer exists." };

      await cmsDb.post.update({
        where: { id },
        data: {
          ...common,
          tagsJson: tags,
          // Set once, on first publish, and kept. Fixing a typo must not
          // move a post back to the top of the list.
          publishedAt:
            status === "PUBLISHED" ? (existing.publishedAt ?? new Date()) : null,
        },
      });
    } else {
      const created = await cmsDb.post.create({
        data: {
          ...common,
          tagsJson: tags,
          publishedAt: status === "PUBLISHED" ? new Date() : null,
        },
      });
      savedSlug = created.slug;
    }
  } else {
    if (id) {
      const existing = await cmsDb.page.findUnique({
        where: { id },
        select: { publishedAt: true },
      });
      if (!existing) return { error: "That page no longer exists." };

      await cmsDb.page.update({
        where: { id },
        data: {
          ...common,
          publishedAt:
            status === "PUBLISHED" ? (existing.publishedAt ?? new Date()) : null,
        },
      });
    } else {
      const created = await cmsDb.page.create({
        data: {
          ...common,
          publishedAt: status === "PUBLISHED" ? new Date() : null,
        },
      });
      savedSlug = created.slug;
    }
  }

  // Two layers to drop: the cached reads in `queries.ts`, and the cached
  // pages rendered from them. The tag covers the first, the paths the
  // second — and the item needs invalidating alongside its list.
  updateTag(CMS_TAG);
  revalidatePath(kind === "post" ? "/blog" : "/");
  revalidatePath(kind === "post" ? `/blog/${savedSlug}` : `/${savedSlug}`);
  revalidatePath(`/admin/${kind}s`);

  if (!id) redirect(`/admin/${kind}s`);
  return { ok: true };
}

export async function deleteContentAction(
  kind: ContentKind,
  id: string,
): Promise<void> {
  // Deleting published content is an admin decision, not an editor one.
  await requireRole("ADMIN");

  if (kind === "post") {
    await cmsDb.post.delete({ where: { id } }).catch(() => {});
  } else {
    await cmsDb.page.delete({ where: { id } }).catch(() => {});
  }

  updateTag(CMS_TAG);
  revalidatePath(kind === "post" ? "/blog" : "/");
  revalidatePath(`/admin/${kind}s`);
  redirect(`/admin/${kind}s`);
}

/** Publish or unpublish without opening the editor. */
export async function toggleStatusAction(
  kind: ContentKind,
  id: string,
): Promise<CmsState> {
  await requireRole("EDITOR");

  if (kind === "post") {
    const post = await cmsDb.post.findUnique({ where: { id } });
    if (!post) return { error: "That post no longer exists." };

    const next = post.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    await cmsDb.post.update({
      where: { id },
      data: {
        status: next,
        publishedAt: next === "PUBLISHED" ? (post.publishedAt ?? new Date()) : null,
      },
    });
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath("/blog");
  } else {
    const page = await cmsDb.page.findUnique({ where: { id } });
    if (!page) return { error: "That page no longer exists." };

    const next = page.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    await cmsDb.page.update({
      where: { id },
      data: {
        status: next,
        publishedAt: next === "PUBLISHED" ? (page.publishedAt ?? new Date()) : null,
      },
    });
    revalidatePath(`/${page.slug}`);
  }

  updateTag(CMS_TAG);
  revalidatePath(`/admin/${kind}s`);
  return { ok: true };
}
