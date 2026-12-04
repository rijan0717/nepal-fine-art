import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole, hasRole } from "@/lib/auth/guards";
import { getCommissionWorkForAdmin } from "@/lib/commissions/queries";
import { deleteCommissionAction } from "@/lib/commissions/actions";
import { CommissionForm } from "@/components/admin/commission-form";
import { CommissionImages } from "@/components/admin/commission-images";

export const metadata = { title: "Commission", robots: { index: false } };

export default async function EditCommissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("EDITOR");
  const { id } = await params;

  const work = await getCommissionWorkForAdmin(id);
  if (!work) notFound();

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

      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <h1 className="text-3xl text-ink">{work.titleEn}</h1>
        {work.published && (
          <Link
            href={`/commissions/${work.slugEn}`}
            className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
          >
            View as a visitor →
          </Link>
        )}
      </div>

      <div className="space-y-12">
        <CommissionImages commissionId={work.id} images={work.images} />

        <CommissionForm
          id={work.id}
          values={{
            titleEn: work.titleEn,
            titleNe: work.titleNe,
            slugEn: work.slugEn,
            slugNe: work.slugNe,
            summaryEn: work.summaryEn,
            summaryNe: work.summaryNe,
            briefEn: work.briefEn,
            briefNe: work.briefNe,
            processEn: work.processEn,
            processNe: work.processNe,
            mediumEn: work.mediumEn,
            mediumNe: work.mediumNe,
            clientCreditEn: work.clientCreditEn,
            clientCreditNe: work.clientCreditNe,
            widthCm: work.widthCm,
            heightCm: work.heightCm,
            year: work.year,
            weeksTaken: work.weeksTaken,
            position: work.position,
            published: work.published,
          }}
        />

        {/* Soft delete, ADMIN only: a portfolio page that has been linked
            to should stop being published, not start 404ing for everyone
            who saved the link. */}
        {hasRole(user, "ADMIN") && (
          <form
            action={deleteCommissionAction.bind(null, work.id)}
            className="border-t border-line pt-6"
          >
            <button
              type="submit"
              className="text-sm text-danger hover:underline underline-offset-4"
            >
              Archive this commission
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export const instant = false;
