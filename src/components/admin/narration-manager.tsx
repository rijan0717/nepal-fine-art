"use client";

import { useActionState, useTransition, useState } from "react";
import {
  removeArtworkAudioAction,
  uploadArtworkAudioAction,
  type MediaState,
} from "@/lib/media/actions";
import { Field, FormError } from "@/components/ui/field";
import {
  ACCEPTED_AUDIO_TYPES,
  MAX_AUDIO_UPLOAD_BYTES,
} from "@/lib/media/constants";

/**
 * Spoken narration for one artwork, a track per language.
 *
 * Two independent uploads rather than one with a language select: a gallery
 * records these at different times, usually with different people, and a
 * single control makes it hard to see at a glance which language is still
 * missing.
 */

const MB = Math.round(MAX_AUDIO_UPLOAD_BYTES / 1024 / 1024);

export function NarrationManager({
  artworkId,
  englishUrl,
  nepaliUrl,
  storage,
}: {
  artworkId: string;
  englishUrl: string | null;
  nepaliUrl: string | null;
  storage: { name: string; durable: boolean };
}) {
  return (
    <section className="border border-line p-6 space-y-6">
      <div>
        <h2 className="text-xl text-ink">Audio narration</h2>
        <p className="text-sm text-ink-muted mt-1">
          A spoken description of the work, offered on the artwork page in the
          language the visitor is reading. The file is served exactly as
          uploaded — there is no conversion step — so upload MP3 or M4A unless
          you have a reason not to. Up to {MB}MB.
        </p>
      </div>

      {!storage.durable && (
        <p role="status" className="border-l-2 border-danger bg-paper p-3 text-sm">
          <span className="text-danger">
            Storage is &ldquo;{storage.name}&rdquo; — files are written to this
            server&rsquo;s own disk.
          </span>{" "}
          <span className="text-ink-muted">
            On a platform with an ephemeral filesystem these uploads will not
            survive a deploy.
          </span>
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <NarrationTrack
          artworkId={artworkId}
          locale="en"
          label="English"
          url={englishUrl}
        />
        <NarrationTrack
          artworkId={artworkId}
          locale="ne"
          label="Nepali"
          url={nepaliUrl}
        />
      </div>
    </section>
  );
}

function NarrationTrack({
  artworkId,
  locale,
  label,
  url,
}: {
  artworkId: string;
  locale: "en" | "ne";
  label: string;
  url: string | null;
}) {
  const upload = uploadArtworkAudioAction.bind(null, artworkId, locale);
  const [state, action, uploading] = useActionState<MediaState, FormData>(
    upload,
    {},
  );
  const [removing, startRemove] = useTransition();
  const [removeError, setRemoveError] = useState<string | null>(null);

  function handleRemove() {
    setRemoveError(null);
    startRemove(async () => {
      const res = await removeArtworkAudioAction(artworkId, locale);
      if (res.error) setRemoveError(res.error);
    });
  }

  const inputId = `narration-${locale}`;

  return (
    <div className="space-y-3">
      <h3 className="text-sm uppercase tracking-wider text-ink-faint">
        {label}
      </h3>

      {url ? (
        <div className="space-y-3">
          {/* The same native player the visitor gets, so what is checked
              here is what ships. */}
          <audio
            controls
            preload="none"
            src={url}
            className="w-full"
            aria-label={`${label} narration`}
          />
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing}
            className="text-sm text-danger underline underline-offset-4 disabled:opacity-50"
          >
            {removing ? "Removing…" : "Remove this narration"}
          </button>
          {removeError && <FormError message={removeError} />}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">No {label} narration yet.</p>
      )}

      <form action={action} className="space-y-3">
        <Field
          label={url ? `Replace the ${label} narration` : `Upload ${label} narration`}
          htmlFor={inputId}
          hint={`MP3, M4A, OGG, WAV or WebM, up to ${MB}MB.`}
        >
          <input
            id={inputId}
            name="file"
            type="file"
            required
            accept={ACCEPTED_AUDIO_TYPES.join(",")}
            className="block w-full text-sm text-ink file:mr-4 file:border file:border-line file:bg-paper file:px-4 file:py-2 file:text-sm file:text-ink hover:file:border-ink-faint"
          />
        </Field>

        <FormError message={state.error} />
        {state.ok && (
          <p role="status" className="text-sm text-available">
            Uploaded.
          </p>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="border border-line px-4 py-2 text-sm text-ink hover:border-ink transition-colors disabled:opacity-50"
        >
          {uploading ? "Uploading…" : "Upload"}
        </button>
      </form>
    </div>
  );
}
