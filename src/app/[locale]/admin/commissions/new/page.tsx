import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { CommissionForm } from "@/components/admin/commission-form";

export const metadata = { title: "New commission", robots: { index: false } };

/** Photographs come after the record exists — an upload needs something to
 *  attach to — so this page is the text and nothing else. */
export default async function NewCommissionPage() {
  await requireRole("EDITOR");

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/admin/commissions"
          className="text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
        >
          ← Commissions
        </Link>
      </nav>

      <h1 className="text-3xl text-ink mb-8">New commission</h1>
      <CommissionForm />
    </div>
  );
}

export const instant = false;
