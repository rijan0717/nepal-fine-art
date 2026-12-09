"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { deleteArtistAction, reorderArtistsAction } from "@/lib/artist/actions";
import type { AdminArtist } from "@/lib/artist/admin";
import { FormError } from "@/components/ui/field";
import { ArtistEditor } from "./artist-editor";

/**
 * The roster.
 *
 * Modelled on the FAQ screen, and for the same reason: with every editor
 * open at once a list of artists is a page you scroll past rather than a
 * list you read. One line each, and the editor opens underneath.
 *
 * ORDER MATTERS HERE in a way it does not on the FAQ screen. The artist at
 * the top leads: they are the one the home page introduces and the one
 * /press speaks for. The list says so rather than leaving it to be
 * discovered.
 */
export function ArtistRoster({ artists }: { artists: AdminArtist[] }) {
  const [order, setOrder] = useState(artists);

  /**
   * One row open at a time, not a set.
   *
   * Editing two biographies at once is not a thing anyone does, and
   * allowing it brings back the wall of forms this collapse removes.
   * Opening a second row closes the first — anything typed and not saved is
   * lost, which is why Save sits inside the open editor.
   */
  const [open, setOpen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // Compared by id against the order the server sent, so a reorder that
  // ends where it started does not offer to save nothing.
  const dirty = order.some((a, i) => a.id !== artists[i]?.id);

  function nudge(id: string, delta: number) {
    setSaved(false);
    setOrder((current) => {
      const from = current.findIndex((a) => a.id === id);
      const to = from + delta;
      if (from === -1 || to < 0 || to >= current.length) return current;
      const next = [...current];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });
  }

  function saveOrder() {
    setError(null);
    startTransition(async () => {
      const res = await reorderArtistsAction(order.map((a) => a.id));
      if (res.error) setError(res.error);
      else setSaved(true);
    });
  }

  function remove(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteArtistAction(id);
      if (res.error) {
        setError(res.error);
        setConfirming(null);
      } else {
        setOrder((current) => current.filter((a) => a.id !== id));
        setConfirming(null);
        if (open === id) setOpen(null);
      }
    });
  }

  if (order.length === 0) {
    return (
      <p className="border border-line bg-paper p-5 text-sm text-ink-muted">
        No artists yet. Add the first one below.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && <FormError message={error} />}

      <ul className="space-y-2">
        {order.map((artist, i) => {
          const isOpen = open === artist.id;
          return (
            <li key={artist.id} className="border border-line bg-paper">
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="w-6 shrink-0 text-xs tabular-nums text-ink-faint">
                  {i + 1}
                </span>

                <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-paper-deep">
                  {artist.photoUrl && (
                    <Image
                      src={artist.photoUrl}
                      alt=""
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  )}
                </span>

                <span className="truncate text-sm text-ink">{artist.nameEn}</span>

                {i === 0 && (
                  <span
                    title="Introduced on the home page"
                    className="shrink-0 border border-line px-2 py-0.5 text-xs text-ink-faint"
                  >
                    Leads
                  </span>
                )}

                <span className="shrink-0 text-xs text-ink-faint">
                  {artist.artworkCount}{" "}
                  {artist.artworkCount === 1 ? "work" : "works"}
                </span>

                <span className="ml-auto flex shrink-0 items-center gap-1">
                  <NudgeButton
                    label={`Move ${artist.nameEn} up`}
                    disabled={i === 0 || pending}
                    onClick={() => nudge(artist.id, -1)}
                    direction="up"
                  />
                  <NudgeButton
                    label={`Move ${artist.nameEn} down`}
                    disabled={i === order.length - 1 || pending}
                    onClick={() => nudge(artist.id, 1)}
                    direction="down"
                  />
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : artist.id)}
                    className="border border-line px-3 py-1 text-xs text-ink-muted hover:border-ink hover:text-ink transition-colors"
                  >
                    {isOpen ? "Close" : "Edit"}
                  </button>
                </span>
              </div>

              {isOpen && <ArtistEditor artist={artist} />}

              {isOpen && (
                <div className="border-t border-line px-5 py-3">
                  {confirming === artist.id ? (
                    <span className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="text-ink">
                        Remove {artist.nameEn}?
                      </span>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => remove(artist.id)}
                        className="text-danger underline underline-offset-4 disabled:opacity-50"
                      >
                        Yes, remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(null)}
                        className="text-ink-muted underline underline-offset-4"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirming(artist.id)}
                      className="text-sm text-danger underline underline-offset-4"
                    >
                      Remove this artist
                    </button>
                  )}
                  {artist.artworkCount > 0 && (
                    <p className="mt-2 text-xs text-ink-faint">
                      {artist.nameEn} has {artist.artworkCount}{" "}
                      {artist.artworkCount === 1 ? "artwork" : "artworks"}.
                      Those must be reattributed before this artist can be
                      removed.
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Reordering is held until it is confirmed, so a mis-click does not
          silently change which artist the home page introduces. */}
      {dirty && (
        <div className="flex flex-wrap items-center gap-3 border border-accent bg-paper p-3">
          <p className="text-sm text-ink">
            The order has changed. {order[0]?.nameEn} would lead.
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={saveOrder}
            className="bg-ink text-paper px-4 py-2 text-sm hover:bg-deep transition-colors disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save the order"}
          </button>
          <button
            type="button"
            onClick={() => setOrder(artists)}
            className="text-sm text-ink-muted underline underline-offset-4"
          >
            Undo
          </button>
        </div>
      )}

      {saved && !dirty && (
        <p role="status" className="text-sm text-ink-muted">
          Order saved.
        </p>
      )}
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
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="border border-line px-2 py-1 text-ink-muted hover:border-ink hover:text-ink transition-colors disabled:opacity-30"
    >
      <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true">
        <path
          d={direction === "up" ? "M8 3 L13 11 L3 11 Z" : "M8 13 L3 5 L13 5 Z"}
          fill="currentColor"
        />
      </svg>
    </button>
  );
}
