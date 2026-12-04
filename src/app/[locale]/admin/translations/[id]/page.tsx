import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole, hasRole } from "@/lib/auth/guards";
import { getTranslationRecord } from "@/lib/translations/queries";
import { isTranslatableKind, KINDS } from "@/lib/translations/registry";
import { markReviewedAction } from "@/lib/translations/actions";
import { TranslationForm } from "@/components/admin/translation-form";
import { machineTranslationEnabled } from "@/lib/translations/machine";

export const metadata = { title: "Translate" };

/**
 * One record's Nepali.
 *
 * The route parameter is `<kind>:<id>` rather than two segments. The queue
 * mixes artworks, themes, categories and places, and a single id would not
 * say which collection to look in — while a nested `/admin/translations/
 * artwork/<id>` route would have to be declared four times over in the
 * pathname config for no gain.
 */
export default async function TranslationEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("TRANSLATOR");

  const { id: param } = await params;
  const [kind, id] = param.split(":");

  if (!isTranslatableKind(kind) || !id) notFound();

  const record = await getTranslationRecord(kind, id);
  if (!record) notFound();

  const spec = KINDS[kind];
  const canReview = hasRole(user, "EDITOR");

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/admin/translations"
          className="text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
        >
          ← Translations
        </Link>
      </nav>

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-ink-faint mb-1">
            {spec.label}
          </p>
          <h1 className="text-2xl text-ink">{record.title}</h1>
        </div>

        {record.status && (
          <div className="text-right">
            <p className="text-xs text-ink-faint mb-2">
              Status: {record.status}
            </p>
            {canReview && record.status === "TRANSLATED" && (
              <form action={markReviewedAction.bind(null, kind, id)}>
                <button
                  type="submit"
                  className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors"
                >
                  Mark reviewed
                </button>
              </form>
            )}
            {!canReview && record.status === "TRANSLATED" && (
              <p className="text-xs text-ink-faint max-w-[16rem]">
                Waiting on an editor to review it.
              </p>
            )}
          </div>
        )}
      </header>

      <TranslationForm
        record={record}
        machineEnabled={machineTranslationEnabled()}
      />
    </div>
  );
}

export const instant = false;
