"use client";

import { useActionState, useRef, useState } from "react";
import {
  createBadgeAction,
  deleteBadgeAction,
  updateBadgeAction,
  type BadgeActionState,
} from "@/lib/admin/badge-actions";
import { BADGE_TONES, type BadgeTone } from "@/lib/badges/tones";
import { BadgePill } from "@/components/gallery/badge-pill";
import type { AdminBadge } from "@/lib/admin/badges";

/**
 * Badge CRUD, laid out like the catalogue taxonomy screen so an editor
 * who has added a category already knows how to add a badge.
 *
 * Rows collapse to a line with edit and delete, matching the FAQ screen.
 * The difference from the taxonomy manager is the live preview: a badge
 * is a visual object, and picking a tone from a list of words without
 * seeing it is guesswork.
 */
export function BadgeManager({ badges }: { badges: AdminBadge[] }) {
  return (
    /* @container, not a viewport breakpoint — the admin sidebar takes
       16rem, so the window's width says little about this panel's. */
    <div className="@container">
      <div className="grid gap-8 @4xl:grid-cols-[minmax(0,22rem)_1fr] items-start">
        <NewBadgeForm />
        <BadgeTable badges={badges} />
      </div>
    </div>
  );
}

const LABEL =
  "block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5";
const FIELD =
  "w-full border border-line bg-paper px-3 py-2 text-base text-ink focus-visible:border-accent";

function NewBadgeForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [nameEn, setNameEn] = useState("");
  const [tone, setTone] = useState<BadgeTone>("accent");

  const [state, formAction, pending] = useActionState(
    async (prev: BadgeActionState, data: FormData) => {
      const res = await createBadgeAction(prev, data);
      if (res.ok) {
        formRef.current?.reset();
        setNameEn("");
        setTone("accent");
      }
      return res;
    },
    {},
  );

  return (
    <form
      ref={formRef}
      action={formAction}
      className="@container border border-line bg-paper p-5 space-y-4"
    >
      <div>
        <h2 className="text-lg font-medium text-ink">Add a badge</h2>
        <p className="text-xs text-ink-faint mt-1">
          A short editorial label — &ldquo;Best seller&rdquo;, &ldquo;Antique
          piece&rdquo;. Shown on the card under the title.
        </p>
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p
          role="status"
          className="border-l-2 border-accent bg-paper-sunk px-3 py-2 text-xs text-ink"
        >
          {state.ok}
        </p>
      )}

      <div>
        <label className={LABEL} htmlFor="badge-nameEn">
          Name (English)
        </label>
        <input
          id="badge-nameEn"
          name="nameEn"
          required
          maxLength={40}
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          placeholder="e.g. Best seller"
          className={FIELD}
        />
        {state.fieldErrors?.nameEn && (
          <p className="mt-1 text-xs text-danger">{state.fieldErrors.nameEn[0]}</p>
        )}
      </div>

      <div>
        <label className={LABEL} htmlFor="badge-nameNe">
          Name (Nepali)
        </label>
        <input
          id="badge-nameNe"
          name="nameNe"
          maxLength={60}
          lang="ne"
          className={FIELD}
        />
      </div>

      <ToneChooser value={tone} onChange={setTone} idPrefix="new" />

      {/* The point of the colour list: see it before saving it. */}
      <div>
        <span className={LABEL}>Preview</span>
        <BadgePill
          badge={{
            id: "preview",
            nameEn: nameEn.trim() || "Best seller",
            nameNe: null,
            tone,
          }}
          locale="en"
        />
      </div>

      <div className="grid gap-4 @sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="badge-position">
            Display order
          </label>
          <input
            id="badge-position"
            name="position"
            type="number"
            min={0}
            max={9999}
            defaultValue={0}
            className={FIELD}
          />
          <p className="mt-1 text-xs text-ink-faint">Lower shows first.</p>
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="published" defaultChecked />
            Published
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-[#1E2557] text-white px-4 py-2.5 text-sm font-medium hover:bg-[#171d45] transition-colors disabled:opacity-60"
      >
        {pending ? "Adding…" : "Add badge"}
      </button>
    </form>
  );
}

function ToneChooser({
  value,
  onChange,
  idPrefix,
}: {
  value: BadgeTone;
  onChange: (tone: BadgeTone) => void;
  idPrefix: string;
}) {
  return (
    <fieldset>
      <legend className={LABEL}>Colour</legend>
      <div className="flex flex-wrap gap-2">
        {BADGE_TONES.map((tone) => (
          <label
            key={tone}
            className={`cursor-pointer border px-1 py-1 transition-colors ${
              value === tone ? "border-ink" : "border-line hover:border-ink-faint"
            }`}
          >
            <input
              type="radio"
              name="tone"
              value={tone}
              checked={value === tone}
              onChange={() => onChange(tone)}
              className="sr-only"
              id={`${idPrefix}-tone-${tone}`}
            />
            <BadgePill
              badge={{ id: tone, nameEn: tone, nameNe: null, tone }}
              locale="en"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function BadgeTable({ badges }: { badges: AdminBadge[] }) {
  if (badges.length === 0) {
    return (
      <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
        No badges yet. Add one on the left.
      </p>
    );
  }

  return (
    <div className="border border-line bg-paper">
      <p className="border-b border-line px-4 py-3 text-xs text-ink-muted">
        Shown on artwork cards. Unpublish to hide a badge without losing
        which pieces carry it.
      </p>
      <ul>
        {badges.map((badge) => (
          <BadgeRow key={badge.id} badge={badge} />
        ))}
      </ul>
    </div>
  );
}

function BadgeRow({ badge }: { badge: AdminBadge }) {
  const [open, setOpen] = useState(false);

  return (
    <li className="border-b border-line last:border-0">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="w-8 shrink-0 text-xs text-ink-faint tabular-nums">
          {badge.position}
        </span>
        <BadgePill
          badge={badge}
          locale="en"
          className={badge.published ? "" : "opacity-45"}
        />
        {!badge.published && (
          <span className="text-xs text-ink-faint">Unpublished</span>
        )}
        <span className="ml-auto text-xs text-ink-muted tabular-nums">
          {badge.artworkCount}{" "}
          {badge.artworkCount === 1 ? "piece" : "pieces"}
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="border border-line px-2.5 py-1 text-xs text-ink hover:border-ink transition-colors"
        >
          {open ? "Cancel" : "Edit"}
        </button>
        <DeleteBadgeButton badge={badge} />
      </div>

      {open && <EditBadgeForm badge={badge} onDone={() => setOpen(false)} />}
    </li>
  );
}

function EditBadgeForm({
  badge,
  onDone,
}: {
  badge: AdminBadge;
  onDone: () => void;
}) {
  const [tone, setTone] = useState<BadgeTone>(badge.tone);
  const [nameEn, setNameEn] = useState(badge.nameEn);
  const [state, formAction, pending] = useActionState(updateBadgeAction, {});

  return (
    <form
      action={formAction}
      className="@container space-y-4 border-t border-line bg-paper-sunk p-4"
    >
      <input type="hidden" name="id" value={badge.id} />

      <div className="grid gap-4 @lg:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`e-name-${badge.id}`}>
            Name (English)
          </label>
          <input
            id={`e-name-${badge.id}`}
            name="nameEn"
            required
            maxLength={40}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            className={FIELD}
          />
        </div>
        <div>
          <label className={LABEL} htmlFor={`e-namene-${badge.id}`}>
            Name (Nepali)
          </label>
          <input
            id={`e-namene-${badge.id}`}
            name="nameNe"
            defaultValue={badge.nameNe ?? ""}
            maxLength={60}
            lang="ne"
            className={FIELD}
          />
        </div>
      </div>

      <ToneChooser value={tone} onChange={setTone} idPrefix={badge.id} />

      <div className="grid gap-4 @lg:grid-cols-2">
        <div className="w-28">
          <label className={LABEL} htmlFor={`e-pos-${badge.id}`}>
            Order
          </label>
          <input
            id={`e-pos-${badge.id}`}
            name="position"
            type="number"
            min={0}
            max={9999}
            defaultValue={badge.position}
            className={FIELD}
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="published"
              defaultChecked={badge.published}
            />
            Published
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button
          type="submit"
          disabled={pending}
          className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors"
        >
          Close
        </button>
        {state.ok && (
          <p role="status" className="text-sm text-available">
            {state.ok}
          </p>
        )}
        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}

/**
 * Deleting, with the consequence stated before it happens.
 *
 * Two presses rather than a `confirm()`: a native dialog cannot say how
 * many pieces are about to lose the badge, and that is the one fact the
 * editor needs.
 */
function DeleteBadgeButton({ badge }: { badge: AdminBadge }) {
  const [armed, setArmed] = useState(false);
  const [state, formAction, pending] = useActionState(deleteBadgeAction, {});

  if (!armed) {
    return (
      <button
        type="button"
        onClick={() => setArmed(true)}
        className="border border-line px-2.5 py-1 text-xs text-danger hover:border-danger transition-colors"
      >
        Delete
      </button>
    );
  }

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="id" value={badge.id} />
      <span className="text-xs text-ink-muted">
        {badge.artworkCount > 0
          ? `Remove from ${badge.artworkCount} ${
              badge.artworkCount === 1 ? "piece" : "pieces"
            }?`
          : "Delete?"}
      </span>
      <button
        type="submit"
        disabled={pending}
        className="bg-danger text-paper px-2.5 py-1 text-xs disabled:opacity-60"
      >
        {pending ? "…" : "Yes"}
      </button>
      <button
        type="button"
        onClick={() => setArmed(false)}
        className="border border-line px-2.5 py-1 text-xs text-ink"
      >
        No
      </button>
      {state.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
