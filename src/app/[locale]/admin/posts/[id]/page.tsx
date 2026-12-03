import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { saveContentAction } from "@/lib/cms/actions";
import { getPostForAdmin } from "@/lib/cms/queries";
import { ContentForm } from "@/components/cms/content-form";
import { formatTags } from "@/lib/cms/slug";

/** Stored as JSON; the form edits it as a comma-separated line. */
function parseTagsJson(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export const metadata = { title: "Edit post", robots: { index: false } };

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("EDITOR");
  const { id } = await params;

  const record = await getPostForAdmin(id);
  if (!record) notFound();

  const action = saveContentAction.bind(null, "post", record.id);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl text-ink mb-1">{record.title}</h1>
        <p className="text-sm text-ink-muted">
          {record.status === "PUBLISHED" ? "Published" : "Draft"} · last updated{" "}
          {new Date(record.updatedAt).toLocaleDateString("en-GB")}
        </p>
      </div>

      <ContentForm
        kind="post"
        action={action}
        defaults={{
          id: record.id,
          title: record.title,
          slug: record.slug,
          featuredImage: record.featuredImage,
          galleryJson: record.galleryJson,
          body: record.body,
          status: record.status,
          tags: formatTags(parseTagsJson(record.tagsJson)),
        }}
      />
    </div>
  );
}

export const instant = false;
