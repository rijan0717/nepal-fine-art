import { requireRole } from "@/lib/auth/guards";
import { saveContentAction } from "@/lib/cms/actions";
import { ContentForm } from "@/components/cms/content-form";

export const metadata = { title: "New page", robots: { index: false } };

export default async function NewPagePage() {
  await requireRole("EDITOR");

  // `bind` rather than a closure: a server action has to be a
  // top-level export, so the kind and the id travel as bound arguments.
  const action = saveContentAction.bind(null, "page", null);

  return (
    <div>
      <h1 className="text-3xl text-ink mb-8">New page</h1>
      <ContentForm
        kind="page"
        action={action}
        defaults={{
          id: null,
          title: "",
          slug: "",
          featuredImage: null,
          galleryJson: null,
          body: "",
          status: "DRAFT",
          tags: "",
        }}
      />
    </div>
  );
}

export const instant = false;
