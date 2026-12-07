import { requireRole } from "@/lib/auth/guards";
import { listFaqsForAdmin } from "@/lib/faq/queries";
import { seedFaqsAction } from "@/lib/faq/actions";
import { NewFaqForm } from "@/components/admin/new-faq-form";
import { FaqReorderList } from "@/components/admin/faq-reorder-list";

export const metadata = { title: "FAQ" };

/**
 * Managing the frequently asked questions.
 *
 * This page is a Server Component and stays one: it reads the rows and
 * hands them to the list, which owns the drag state and renders each
 * row's editor itself. It does NOT pass the editor down as a render
 * prop — a function cannot cross the server/client boundary, and doing
 * so threw "Functions are not valid as a child of Client Components"
 * at runtime, past both tsc and the production build.
 *
 * Each row's form posts to a server action, so editing one question
 * cannot overwrite another and the forms work without JavaScript —
 * which matters on the screen that decides what the public FAQ says.
 */
export default async function AdminFaqsPage() {
  await requireRole("EDITOR");

  const rows = await listFaqsForAdmin();

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">FAQ</h1>
        <p className="text-sm text-ink-muted">
          Shown on the public FAQ page, in the order below, and used to build
          its structured data — so this copy is what a search engine is most
          likely to quote. Unpublish to hide a question without losing it.
        </p>
      </header>

      {rows.length === 0 && (
        <div className="mb-8 border border-line bg-paper p-5">
          <p className="text-sm text-ink mb-1">
            Nothing here yet, so the public page is serving the built-in
            questions.
          </p>
          <p className="text-sm text-ink-muted mb-4">
            Import those ten as a starting point, then edit them here. This
            only works while the list is empty, so it cannot overwrite
            anything you have written.
          </p>
          <form action={seedFaqsAction}>
            <button
              type="submit"
              className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors"
            >
              Import the built-in questions
            </button>
          </form>
        </div>
      )}

      <NewFaqForm />

      {rows.length > 0 && (
        <div className="mt-10">
          <FaqReorderList rows={rows} />
        </div>
      )}
    </div>
  );
}

// Reads the collection uncached so an editor never sees their own save
// one render behind — the same as every other admin list.
export const instant = false;
