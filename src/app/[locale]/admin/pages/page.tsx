import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listPagesForAdmin } from "@/lib/cms/queries";
import { ContentList } from "@/components/cms/content-list";

export const metadata = { title: "Pages", robots: { index: false } };

export default async function AdminPagesPage() {
  const user = await requireRole("EDITOR");
  const rows = await listPagesForAdmin();

  return (
    <div>
      <div className="flex items-start justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl text-ink mb-1">Pages</h1>
          <p className="text-sm text-ink-muted">
            {rows.length} total ·{" "}
            {rows.filter((r) => r.status === "PUBLISHED").length} published
          </p>
        </div>

        <Link
          href="/admin/pages/new"
          className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors whitespace-nowrap"
        >
          New page
        </Link>
      </div>

      <ContentList
        kind="page"
        rows={rows}
        canDelete={user.role === "ADMIN"}
      />
    </div>
  );
}

// Reads the session cookie and the CMS database on every request.
export const instant = false;
