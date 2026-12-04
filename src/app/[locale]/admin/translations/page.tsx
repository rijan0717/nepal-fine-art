import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listTranslationQueue } from "@/lib/translations/queries";
import { KINDS } from "@/lib/translations/registry";

export const metadata = { title: "Translations" };

/**
 * The translation queue.
 *
 * Shows what is MISSING rather than everything that exists. A translator
 * opening this screen wants the list of work, not a catalogue with the
 * finished items mixed in — so completed records are collapsed to a count
 * per kind and the rows are the gaps.
 *
 * TRANSLATOR and above. The role exists so Nepali review can be delegated
 * to someone trusted with language without also handing them orders, and
 * this is the screen that role is for.
 */
export default async function TranslationsPage() {
  const user = await requireRole("TRANSLATOR");
  const groups = await listTranslationQueue();

  const outstanding = groups.reduce((n, g) => n + g.rows.length, 0);

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">Translations</h1>
        <p className="text-sm text-ink-muted">
          Records whose Nepali is missing, and reader suggestions waiting on
          them. English is the fallback everywhere, so nothing here is broken
          — it is just being read in the wrong language.
        </p>
      </header>

      {outstanding === 0 ? (
        <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
          Every record has its Nepali. Nothing is waiting.
        </p>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => {
            const spec = KINDS[group.kind];
            if (group.rows.length === 0) return null;

            return (
              <section key={group.kind}>
                <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
                  {group.label}
                  <span className="text-ink-faint/70">
                    {" "}
                    · {group.rows.length} waiting
                    {group.complete > 0 && `, ${group.complete} done`}
                  </span>
                </h2>

                <ul className="border-t border-line">
                  {group.rows.map((row) => (
                    <li
                      key={`${row.kind}-${row.id}`}
                      className="border-b border-line py-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/admin/translations/${row.kind}:${row.id}`}
                          className="text-ink hover:text-accent transition-colors"
                        >
                          {row.title}
                        </Link>
                        <p className="text-xs text-ink-faint">
                          {row.missing.length > 0 ? (
                            <>
                              Missing:{" "}
                              {row.missing
                                .map(
                                  (base) =>
                                    spec.fields.find((f) => f.base === base)
                                      ?.label ?? base,
                                )
                                .join(", ")}
                            </>
                          ) : (
                            "Complete"
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        {row.suggestions > 0 && (
                          <span className="bg-accent/10 text-accent px-2 py-0.5">
                            {row.suggestions} suggestion
                            {row.suggestions === 1 ? "" : "s"}
                          </span>
                        )}
                        {row.status && (
                          <span className="text-ink-faint">{row.status}</span>
                        )}
                        {row.missingEssential.length > 0 && (
                          <span className="text-danger">Needs Nepali</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <p className="mt-10 text-xs text-ink-faint">
        Signed in as {user.name} · {user.role}.{" "}
        {user.role === "TRANSLATOR"
          ? "You can write Nepali and mark a record translated. Marking it reviewed is an editor's job, deliberately — the point of the gate is that someone else reads it."
          : "You can mark a translation reviewed, which is the gate before Nepali copy counts as checked."}
      </p>
    </div>
  );
}

export const instant = false;
