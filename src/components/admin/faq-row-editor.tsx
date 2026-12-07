"use client";

import { deleteFaqAction, updateFaqAction } from "@/lib/faq/actions";
import type { AdminFaq } from "@/lib/faq/queries";

const labelClass =
  "block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5";
const fieldClass =
  "w-full border border-line bg-paper px-3 py-2 text-base text-ink focus-visible:border-accent";

/**
 * The edit form for one question.
 *
 * ITS OWN CLIENT COMPONENT, and that is the point. This markup used to
 * be passed into the reorder list as a `children` render prop from the
 * admin page, which is a Server Component — and a function cannot
 * cross the server/client boundary. React threw "Functions are not
 * valid as a child of Client Components" at runtime, where neither
 * `tsc` nor the build could see it.
 *
 * Server actions are different: they serialise to a reference, so
 * importing `updateFaqAction` and `deleteFaqAction` straight into a
 * client component is fine and the forms still post to the server.
 *
 * Still plain forms, so editing a question needs no JavaScript even
 * though the drag chrome around it does.
 */
export function FaqRowEditor({ row }: { row: AdminFaq }) {
  return (
    <>
      <form action={updateFaqAction} className="space-y-4">
        <input type="hidden" name="id" value={row.id} />
        {/* Sent back unchanged: the order is set by dragging, and two
            controls for one value is how they come to disagree. */}
        <input type="hidden" name="position" value={row.position} />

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

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4">
          <label className="flex items-center gap-2 text-sm text-ink">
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

      {/* Its own form: a delete button inside the edit form would
          submit the edit's fields, and nesting forms is invalid HTML. */}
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
    </>
  );
}
