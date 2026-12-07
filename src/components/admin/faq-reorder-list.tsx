"use client";

import { useState, useTransition } from "react";
import { reorderFaqsAction } from "@/lib/faq/actions";
import type { AdminFaq } from "@/lib/faq/queries";
import { FaqRowEditor } from "./faq-row-editor";

/**
 * Reordering the FAQ by dragging, or by keyboard.
 *
 * DRAG AND DROP IS NOT ENOUGH ON ITS OWN. A drag cannot be performed
 * with a keyboard, and on a touch screen it fights the page's own
 * scrolling. So every row also has move-up and move-down buttons, and
 * they are not a grudging fallback — they are faster than dragging for
 * moving one row one place, which is most of what reordering is. The
 * drag handle is the addition; the buttons are the control.
 *
 * NOTHING SAVES UNTIL YOU SAY SO. The order is local state and a Save
 * button appears once it differs from what is stored. Auto-saving on
 * drop sounds friendlier and is not: a mis-drop becomes a write, and
 * the undo is another drag you have to get right.
 *
 * Native HTML drag events rather than a library. Reordering a short
 * list is a dozen lines of state, and the list is ten rows on an admin
 * screen — not worth 40KB of dependency for the visitor who never sees
 * it, and the project's own convention is to inline things this size.
 */
export function FaqReorderList({ rows }: { rows: AdminFaq[] }) {
  const [order, setOrder] = useState(rows);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // Compared by id against the order the server sent, so a drag that
  // ends where it started does not offer to save nothing.
  const dirty = order.some((row, i) => row.id !== rows[i]?.id);

  function moveTo(fromId: string, toId: string) {
    if (fromId === toId) return;
    setOrder((current) => {
      const from = current.findIndex((r) => r.id === fromId);
      const to = current.findIndex((r) => r.id === toId);
      if (from === -1 || to === -1) return current;
      const next = [...current];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });
    setSaved(false);
  }

  function nudge(id: string, by: -1 | 1) {
    setOrder((current) => {
      const i = current.findIndex((r) => r.id === id);
      const j = i + by;
      if (i === -1 || j < 0 || j >= current.length) return current;
      const next = [...current];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setSaved(false);
  }

  function save() {
    startTransition(async () => {
      await reorderFaqsAction(order.map((r) => r.id));
      setSaved(true);
    });
  }

  return (
    <div>
      {/* Sticky, because the list is long enough that the row you just
          moved is rarely next to the button that saves it. */}
      <div className="sticky top-0 z-10 -mx-1 mb-3 flex flex-wrap items-center gap-3 bg-paper/95 px-1 py-2 backdrop-blur">
        <p className="text-xs text-ink-faint">
          Drag a row by its handle, or use the arrows. The order here is the
          order on the public page.
        </p>

        {dirty && (
          <>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="ml-auto bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save order"}
            </button>
            <button
              type="button"
              onClick={() => setOrder(rows)}
              disabled={pending}
              className="border border-line px-3 py-2 text-sm text-ink hover:border-ink transition-colors"
            >
              Reset
            </button>
          </>
        )}

        {saved && !dirty && (
          <p role="status" className="ml-auto text-sm text-available">
            Order saved.
          </p>
        )}
      </div>

      <ul className="space-y-4">
        {order.map((row, i) => (
          <li
            key={row.id}
            onDragOver={(event) => {
              // Without this the drop is never allowed to happen.
              event.preventDefault();
              setOver(row.id);
            }}
            onDragLeave={() => setOver((o) => (o === row.id ? null : o))}
            onDrop={(event) => {
              event.preventDefault();
              if (dragging) moveTo(dragging, row.id);
              setDragging(null);
              setOver(null);
            }}
            className={`border bg-paper p-5 transition-colors ${
              over === row.id && dragging !== row.id
                ? "border-accent"
                : "border-line"
            } ${dragging === row.id ? "opacity-50" : ""}`}
          >
            <div className="mb-3 flex items-center gap-3 border-b border-line pb-3">
              {/*
                Only the handle is draggable, not the whole row. A row
                that drags from anywhere cannot have text selected in
                it, and these rows are full of text fields.
              */}
              <span
                draggable
                onDragStart={() => setDragging(row.id)}
                onDragEnd={() => {
                  setDragging(null);
                  setOver(null);
                }}
                // Decorative: the buttons beside it do the same job and
                // are what a keyboard or screen-reader user reaches for.
                aria-hidden="true"
                title="Drag to reorder"
                className="cursor-grab active:cursor-grabbing text-ink-faint hover:text-ink select-none"
              >
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
                  <circle cx="6" cy="3" r="1.3" />
                  <circle cx="10" cy="3" r="1.3" />
                  <circle cx="6" cy="8" r="1.3" />
                  <circle cx="10" cy="8" r="1.3" />
                  <circle cx="6" cy="13" r="1.3" />
                  <circle cx="10" cy="13" r="1.3" />
                </svg>
              </span>

              <span className="text-xs tabular-nums text-ink-faint w-6">
                {i + 1}
              </span>

              <span className="truncate text-sm text-ink">{row.questionEn}</span>

              {!row.published && (
                <span className="shrink-0 border border-line px-2 py-0.5 text-xs text-ink-faint">
                  Unpublished
                </span>
              )}

              <span className="ml-auto flex shrink-0 gap-1">
                <NudgeButton
                  label={`Move "${row.questionEn}" up`}
                  disabled={i === 0}
                  onClick={() => nudge(row.id, -1)}
                  direction="up"
                />
                <NudgeButton
                  label={`Move "${row.questionEn}" down`}
                  disabled={i === order.length - 1}
                  onClick={() => nudge(row.id, 1)}
                  direction="down"
                />
              </span>
            </div>

            {/* The editor is imported, not passed in. It used to come
                from the admin page as a `children` render prop — and
                that page is a Server Component, so React refused the
                function at runtime with "Functions are not valid as a
                child of Client Components". Neither tsc nor the build
                catches that; only opening the page does. */}
            <FaqRowEditor row={row} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function NudgeButton({
  label,
  disabled,
  onClick,
  direction,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  direction: "up" | "down";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="border border-line px-2 py-1 text-ink-muted transition-colors hover:border-ink hover:text-ink disabled:opacity-30 disabled:hover:border-line"
    >
      <svg
        viewBox="0 0 16 16"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={direction === "up" ? "m4 10 4-4 4 4" : "m4 6 4 4 4-4"} />
      </svg>
    </button>
  );
}
