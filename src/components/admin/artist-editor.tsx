"use client";

import { useActionState, useTransition, useState } from "react";
import Image from "next/image";
import {
  addExhibitionAction,
  removeArtistPhotoAction,
  removeExhibitionAction,
  saveArtistAction,
  uploadArtistPhotoAction,
  type ArtistActionState,
} from "@/lib/artist/actions";
import type { AdminArtist } from "@/lib/artist/admin";
import { Field, FormError, inputClass } from "@/components/ui/field";
import { MAX_UPLOAD_BYTES } from "@/lib/media/constants";

/**
 * One artist's editor, shown inside an open row of the roster.
 *
 * Three separate forms rather than one, for the reason the artwork screen
 * splits photographs off the record: an upload is a multi-second job with
 * its own failure modes, and bundling it into the main save would mean a
 * failed upload losing a rewritten biography.
 *
 * Every action is bound to this artist's id, so two rows open in sequence
 * cannot write to each other.
 */
export function ArtistEditor({ artist }: { artist: AdminArtist }) {
  return (
    <div className="space-y-8 border-t border-line p-5">
      <PortraitSection artist={artist} />
      <DetailsSection artist={artist} />
      <ExhibitionsSection artist={artist} />
    </div>
  );
}

function Status({ state }: { state: ArtistActionState }) {
  return (
    <>
      <FormError message={state.error} />
      {state.ok && (
        <p
          role="status"
          className="border-l-2 border-available bg-paper p-3 text-sm text-ink"
        >
          {state.ok}
        </p>
      )}
    </>
  );
}

function PortraitSection({ artist }: { artist: AdminArtist }) {
  const upload = uploadArtistPhotoAction.bind(null, artist.id);
  const [state, action, uploading] = useActionState<ArtistActionState, FormData>(
    upload,
    {},
  );
  const [removing, startRemove] = useTransition();
  const [removeError, setRemoveError] = useState<string | null>(null);

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm uppercase tracking-wider text-ink-faint">
          Portrait
        </h3>
        <p className="text-sm text-ink-muted mt-1">
          Shown on the artist page, and on the home page for whichever artist
          leads the roster. Uploads go through the same pipeline as artwork
          photography, so the file is resized and stripped of EXIF.
        </p>
      </div>

      <Status state={state} />
      {removeError && <FormError message={removeError} />}

      <div className="flex flex-wrap items-start gap-6">
        <div className="relative h-40 w-32 shrink-0 overflow-hidden bg-paper-deep">
          {artist.photoUrl ? (
            <Image
              src={artist.photoUrl}
              alt={`Portrait of ${artist.nameEn}`}
              fill
              sizes="128px"
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-center text-[11px] uppercase tracking-wider text-ink-faint">
              None yet
            </span>
          )}
        </div>

        <div className="flex-1 min-w-60 space-y-3">
          <form action={action} className="space-y-3">
            <Field
              label={artist.photoUrl ? "Replace the portrait" : "Upload a portrait"}
              htmlFor={`photo-${artist.id}`}
              hint={`JPEG, PNG, WebP, AVIF or TIFF, up to ${Math.round(
                MAX_UPLOAD_BYTES / 1024 / 1024,
              )}MB. A portrait crop works best.`}
            >
              <input
                id={`photo-${artist.id}`}
                name="file"
                type="file"
                required
                accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
                className="block w-full text-sm text-ink file:mr-4 file:border file:border-line file:bg-paper file:px-4 file:py-2 file:text-sm file:text-ink hover:file:border-ink-faint"
              />
            </Field>
            <button
              type="submit"
              disabled={uploading}
              className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors disabled:opacity-50"
            >
              {uploading ? "Uploading…" : "Upload"}
            </button>
          </form>

          {artist.photoUrl && (
            <button
              type="button"
              disabled={removing}
              onClick={() => {
                setRemoveError(null);
                startRemove(async () => {
                  const res = await removeArtistPhotoAction(artist.id);
                  if (res.error) setRemoveError(res.error);
                });
              }}
              className="text-sm text-danger underline underline-offset-4 disabled:opacity-50"
            >
              {removing ? "Removing…" : "Remove the portrait"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function DetailsSection({ artist }: { artist: AdminArtist }) {
  const save = saveArtistAction.bind(null, artist.id);
  const [state, action, saving] = useActionState<ArtistActionState, FormData>(
    save,
    {},
  );

  return (
    <section className="space-y-5">
      <h3 className="text-sm uppercase tracking-wider text-ink-faint">
        Name, biography and statement
      </h3>

      <form action={action} className="space-y-5">
        <Status state={state} />

        <div className="grid gap-5 lg:grid-cols-2">
          <Field
            label="Name (English)"
            htmlFor={`nameEn-${artist.id}`}
            errors={state.fieldErrors?.nameEn}
          >
            <input
              id={`nameEn-${artist.id}`}
              name="nameEn"
              required
              defaultValue={artist.nameEn}
              className={inputClass}
            />
          </Field>
          <Field
            label="Name (Nepali)"
            htmlFor={`nameNe-${artist.id}`}
            hint="Left blank, the English name is shown in both languages."
            errors={state.fieldErrors?.nameNe}
          >
            <input
              id={`nameNe-${artist.id}`}
              name="nameNe"
              lang="ne-NP"
              defaultValue={artist.nameNe}
              className={inputClass}
            />
          </Field>
        </div>

        <Field
          label="Biography (English)"
          htmlFor={`bioEn-${artist.id}`}
          errors={state.fieldErrors?.bioEn}
        >
          <textarea
            id={`bioEn-${artist.id}`}
            name="bioEn"
            rows={7}
            defaultValue={artist.bioEn}
            className={inputClass}
          />
        </Field>

        <Field
          label="Biography (Nepali)"
          htmlFor={`bioNe-${artist.id}`}
          hint="Flagged for Nepali review before it is published — see CONTRIBUTING §6.4."
          errors={state.fieldErrors?.bioNe}
        >
          <textarea
            id={`bioNe-${artist.id}`}
            name="bioNe"
            rows={7}
            lang="ne-NP"
            defaultValue={artist.bioNe}
            className={inputClass}
          />
        </Field>

        <div className="grid gap-5 lg:grid-cols-2">
          <Field
            label="Statement (English)"
            htmlFor={`statementEn-${artist.id}`}
            errors={state.fieldErrors?.statementEn}
          >
            <textarea
              id={`statementEn-${artist.id}`}
              name="statementEn"
              rows={4}
              defaultValue={artist.statementEn}
              className={inputClass}
            />
          </Field>
          <Field
            label="Statement (Nepali)"
            htmlFor={`statementNe-${artist.id}`}
            errors={state.fieldErrors?.statementNe}
          >
            <textarea
              id={`statementNe-${artist.id}`}
              name="statementNe"
              rows={4}
              lang="ne-NP"
              defaultValue={artist.statementNe}
              className={inputClass}
            />
          </Field>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save this artist"}
        </button>
      </form>
    </section>
  );
}

function ExhibitionsSection({ artist }: { artist: AdminArtist }) {
  const add = addExhibitionAction.bind(null, artist.id);
  const [state, action, adding] = useActionState<ArtistActionState, FormData>(
    add,
    {},
  );
  const [removing, startRemove] = useTransition();
  const [removeError, setRemoveError] = useState<string | null>(null);

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm uppercase tracking-wider text-ink-faint">
          Exhibitions
        </h3>
        <p className="text-sm text-ink-muted mt-1">
          Listed on the artist page and the press page, newest first. An
          exhibition with no dates still shows; the dates are what order it.
        </p>
      </div>

      {removeError && <FormError message={removeError} />}

      {artist.exhibitions.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {artist.exhibitions.map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3"
            >
              <span className="text-ink">{e.titleEn}</span>
              {e.venue && <span className="text-sm text-ink-muted">{e.venue}</span>}
              <span className="text-sm text-ink-faint tabular-nums">
                {e.startsAt ? e.startsAt.slice(0, 4) : "no date"}
              </span>
              <button
                type="button"
                disabled={removing}
                onClick={() => {
                  setRemoveError(null);
                  startRemove(async () => {
                    const res = await removeExhibitionAction(artist.id, e.id);
                    if (res.error) setRemoveError(res.error);
                  });
                }}
                className="ml-auto text-sm text-danger underline underline-offset-4 disabled:opacity-50"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">No exhibitions recorded yet.</p>
      )}

      <form action={action} className="space-y-4 border-t border-line pt-4">
        <Status state={state} />

        <div className="grid gap-4 lg:grid-cols-2">
          <Field
            label="Title (English)"
            htmlFor={`ex-title-${artist.id}`}
            errors={state.fieldErrors?.titleEn}
          >
            <input
              id={`ex-title-${artist.id}`}
              name="titleEn"
              required
              className={inputClass}
            />
          </Field>
          <Field label="Title (Nepali)" htmlFor={`ex-titleNe-${artist.id}`}>
            <input
              id={`ex-titleNe-${artist.id}`}
              name="titleNe"
              lang="ne-NP"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Venue" htmlFor={`ex-venue-${artist.id}`}>
            <input id={`ex-venue-${artist.id}`} name="venue" className={inputClass} />
          </Field>
          <Field label="Opened" htmlFor={`ex-start-${artist.id}`}>
            <input
              id={`ex-start-${artist.id}`}
              name="startsAt"
              type="date"
              className={inputClass}
            />
          </Field>
          <Field label="Closed" htmlFor={`ex-end-${artist.id}`}>
            <input
              id={`ex-end-${artist.id}`}
              name="endsAt"
              type="date"
              className={inputClass}
            />
          </Field>
        </div>

        <button
          type="submit"
          disabled={adding}
          className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors disabled:opacity-50"
        >
          {adding ? "Adding…" : "Add exhibition"}
        </button>
      </form>
    </section>
  );
}
