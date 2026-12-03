import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { saveContentAction } from "@/lib/cms/actions";
import { getPageForAdmin } from "@/lib/cms/queries";
import { ContentForm } from "@/components/cms/content-form";

export const metadata = { title: "Edit page", robots: { index: false } };

export default async function EditPagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("EDITOR");
  const { id } = await params;

  const record = await getPageForAdmin(id);
  if (!record) notFound();

  const action = saveContentAction.bind(null, "page", record.id);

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
        kind="page"
        action={action}
        defaults={{
          id: record.id,
          title: record.title,
          slug: record.slug,
          featuredImage: record.featuredImage,
          galleryJson: record.galleryJson,
          body: record.body,
          status: record.status,
          // Pages have no tags; the field is part of the shared form type.
          tags: "",
        }}
      />
    </div>
  );
}

export const instant = false;
