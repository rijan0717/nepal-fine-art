import Link from "next/link";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { requireRole } from "@/lib/auth/guards";
import { listSuggestions } from "@/lib/translations/queries";
import {
  acceptSuggestionAction,
  deleteSuggestionAction,
  rejectSuggestionAction,
} from "@/lib/translations/actions";
import { KINDS, isTranslatableKind } from "@/lib/translations/registry";

export const metadata = { title: "Nepali suggestions" };

/**
 * Nepali suggested by readers.
 *
 * Accepting one writes it into the record; rejecting one keeps the row so
 * the same suggestion arriving twice is visibly the same suggestion. Nothing
 * here is applied automatically, which is the point: this is an
 * unauthenticated text box, and the gallery's Nepali copy is not something
 * strangers get to edit directly.
 */
export default async function SuggestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("TRANSLATOR");

  const { status } = await searchParams;
  const filter =
    status === "ACCEPTED" || status === "REJECTED" ? status : "NEW";

  const rows = await listSuggestions(filter);

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">Nepali suggestions</h1>
        <p className="text-sm text-ink-muted">
          Sent by readers who found English text on a Nepali page.
        </p>
      </header>

      <nav aria-label="Filter" className="flex gap-4 mb-6 text-sm">
        {(["NEW", "ACCEPTED", "REJECTED"] as const).map((value) => (
          <Link
            key={value}
            href={`/admin/suggestions?status=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={
              filter === value
                ? "text-ink border-b-2 border-ink pb-1"
                : "text-ink-muted hover:text-ink transition-colors pb-1"
            }
          >
            {value[0] + value.slice(1).toLowerCase()}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
          Nothing here.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((row) => {
            const spec = isTranslatableKind(row.kind) ? KINDS[row.kind] : null;
            const fieldLabel =
              spec?.fields.find((f) => f.base === row.field)?.label ??
              row.field;

            return (
              <li key={row.id} className="border border-line bg-paper p-5">
                <p className="text-xs uppercase tracking-wider text-ink-faint mb-2">
                  {spec?.label ?? row.kind} · {fieldLabel}
                </p>

                {row.sourceText && (
                  <p lang="en" className="text-sm text-ink-faint mb-2">
                    Shown as: {row.sourceText}
                  </p>
                )}

                <p lang="ne-NP" className="text-ink mb-3">
                  {row.suggestion}
                </p>

                <p className="text-xs text-ink-faint mb-4">
                  {row.name ?? "Anonymous"}
                  {row.email && ` · ${row.email}`} ·{" "}
                  <time dateTime={row.createdAt.toISOString()}>
                    {row.createdAt.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </time>
                </p>

                {row.status === "NEW" && (
                  <div className="flex flex-wrap items-center gap-4">
                    <form action={acceptSuggestionAction.bind(null, row.id)}>
                      <button
                        type="submit"
                        className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors"
                      >
                        Accept and apply
                      </button>
                    </form>
                    <ConfirmDelete
                      action={deleteSuggestionAction.bind(null, row.id)}
                      label="Delete"
                      question="Delete this suggestion?"
                    />
                    <form action={rejectSuggestionAction.bind(null, row.id)}>
                      <button
                        type="submit"
                        className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
                      >
                        Reject
                      </button>
                    </form>
                    {isTranslatableKind(row.kind) && (
                      <Link
                        href={`/admin/translations/${row.kind}:${row.entityId}`}
                        className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
                      >
                        Open the record
                      </Link>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export const instant = false;
