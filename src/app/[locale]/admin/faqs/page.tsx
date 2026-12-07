import { requireRole } from "@/lib/auth/guards";
import { listFaqsForAdmin } from "@/lib/faq/queries";
import {
  deleteFaqAction,
  seedFaqsAction,
  updateFaqAction,
} from "@/lib/faq/actions";
import { NewFaqForm } from "@/components/admin/new-faq-form";

export const metadata = { title: "FAQ" };

const labelClass =
  "block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5";
const fieldClass =
  "w-full border border-line bg-paper px-3 py-2 text-base text-ink focus-visible:border-accent";

/**
 * Managing the frequently asked questions.
 *
 * Each row is its own form posting to a server action, so editing one
 * question cannot overwrite another and the whole screen works without
 * JavaScript — which matters for the screen that decides what the
 * public FAQ says.
 *
 * Nepali is optional on every field. The public page falls back to
 * English per field, so an English-only question is publishable: a
 * correct answer nobody has translated beats a wrong one waiting for a
 * translator.
 */
export default async function AdminFaqsPage() {
  await requireRole("EDITOR");

  const rows = await listFaqsForAdmin();

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">FAQ</h1>
        <p className="text-sm text-ink-muted">
          Shown on the public FAQ page, in position order, and used to build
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
            Import those eight as a starting point, then edit them here. This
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
        <ul className="mt-10 space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="border border-line bg-paper p-5">
              <form action={updateFaqAction} className="space-y-4">
                <input type="hidden" name="id" value={row.id} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor={`qen-${row.id}`}>
                      Question (English)
                    </label>
                    <input
                      id={`qen-${row.id}`}
                      name="questionEn"
                      defaultValue={row.questionEn}
                      required
                      maxLength={300}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={`qne-${row.id}`}>
                      Question (Nepali)
                    </label>
                    <input
                      id={`qne-${row.id}`}
                      name="questionNe"
                      defaultValue={row.questionNe}
                      maxLength={300}
                      lang="ne"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor={`aen-${row.id}`}>
                      Answer (English)
                    </label>
                    <textarea
                      id={`aen-${row.id}`}
                      name="answerEn"
                      defaultValue={row.answerEn}
                      required
                      rows={5}
                      maxLength={4000}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={`ane-${row.id}`}>
                      Answer (Nepali)
                    </label>
                    <textarea
                      id={`ane-${row.id}`}
                      name="answerNe"
                      defaultValue={row.answerNe}
                      rows={5}
                      maxLength={4000}
                      lang="ne"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-4 border-t border-line pt-4">
                  <div className="w-24">
                    <label className={labelClass} htmlFor={`pos-${row.id}`}>
                      Position
                    </label>
                    <input
                      id={`pos-${row.id}`}
                      name="position"
                      type="number"
                      min={0}
                      max={999}
                      defaultValue={row.position}
                      className={fieldClass}
                    />
                  </div>

                  <label className="flex items-center gap-2 text-sm text-ink pb-2">
                    <input
                      type="checkbox"
                      name="published"
                      defaultChecked={row.published}
                      className="h-4 w-4"
                    />
                    Published
                  </label>

                  <button
                    type="submit"
                    className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors"
                  >
                    Save
                  </button>
                </div>
              </form>

              {/* Its own form, outside the one above: a delete button
                  inside the edit form would submit the edit's fields,
                  and nesting forms is invalid HTML. */}
              <form action={deleteFaqAction} className="mt-3 border-t border-line pt-3">
                <input type="hidden" name="id" value={row.id} />
                <button
                  type="submit"
                  className="text-xs text-danger hover:underline underline-offset-4"
                >
                  Delete this question
                </button>
                <span className="ml-2 text-xs text-ink-faint">
                  Permanent. Unpublish instead if you may want it back.
                </span>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Reads the collection uncached so an editor never sees their own save
// one render behind — the same as every other admin list.
export const instant = false;
