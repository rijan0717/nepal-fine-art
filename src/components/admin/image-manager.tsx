"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  moveArtworkImageAction,
  removeArtworkImageAction,
  setArtworkImageAltAction,
  setArtworkImageFocusAction,
  uploadArtworkImageAction,
  type MediaState,
} from "@/lib/media/actions";
import { Field, FormError, inputClass, labelClass } from "@/components/ui/field";
import { MAX_EDGE, MAX_UPLOAD_BYTES } from "@/lib/media/constants";

/**
 * Photographs for one artwork.
 *
 * Plain `next/image` rather than `ProtectedImage`: this is the admin, where
 * the gallery's own staff need to be able to right-click and check a file.
 * The protection exists to stop visitors taking the work, not to get in the
 * way of the people who own it.
 */

export type AdminImage = {
  mediaId: string;
  url: string;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
  altEn: string | null;
  altNe: string | null;
  focalX: number;
  focalY: number;
};

export function ImageManager({
  artworkId,
  images,
  storage,
}: {
  artworkId: string;
  images: AdminImage[];
  storage: { name: string; durable: boolean };
}) {
  const upload = uploadArtworkImageAction.bind(null, artworkId);
  const [state, action, uploading] = useActionState<MediaState, FormData>(
    upload,
    {},
  );
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <section className="border border-line p-6 space-y-6">
      <div>
        <h2 className="text-xl text-ink">Photographs</h2>
        <p className="text-sm text-ink-muted mt-1">
          The first image is used on the gallery grid, in the cart and in link
          previews. Uploads are resized to {MAX_EDGE}px on the longest edge and
          stripped of EXIF; the original is kept privately and is never served.
          The crop focus is detected automatically on upload — click an image
          below to move it.
        </p>
      </div>

      {!storage.durable && (
        <p role="status" className="border-l-2 border-danger bg-paper p-3 text-sm">
          <span className="text-danger">
            Storage is &ldquo;{storage.name}&rdquo; — files are written to this
            server&rsquo;s own disk.
          </span>{" "}
          <span className="text-ink-muted">
            That is fine on a normal server. On a platform with an ephemeral
            filesystem these uploads will not survive a deploy.
          </span>
        </p>
      )}

      <FormError message={state.error} />
      {state.ok && (
        <p role="status" className="border-l-2 border-available bg-paper p-3 text-sm text-ink">
          Uploaded.
        </p>
      )}

      <form action={action} className="space-y-4">
        <Field
          label="Add a photograph"
          htmlFor="media-file"
          hint={`JPEG, PNG, WebP, AVIF or TIFF, up to ${Math.round(
            MAX_UPLOAD_BYTES / 1024 / 1024,
          )}MB. Convert HEIC files first.`}
        >
          <input
            id="media-file"
            name="file"
            type="file"
            ref={fileInput}
            required
            accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
            className="block w-full text-sm text-ink file:mr-4 file:border file:border-line file:bg-paper file:px-4 file:py-2 file:text-sm file:text-ink hover:file:border-ink-faint"
          />
        </Field>

        <Field
          label="Alt text (English)"
          htmlFor="media-alt"
          hint="Describe the work for someone who cannot see it. Required for accessibility."
        >
          <input id="media-alt" name="altEn" className={inputClass} />
        </Field>

        <button
          type="submit"
          disabled={uploading}
          className="bg-ink text-paper px-6 py-2.5 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {uploading ? "Processing…" : "Upload"}
        </button>
      </form>

      {images.length === 0 ? (
        <p className="text-sm text-ink-faint border-t border-line pt-5">
          No photographs yet. The storefront shows a plain tone in their place.
        </p>
      ) : (
        <ul className="border-t border-line">
          {images.map((image, index) => (
            <ImageRow
              key={image.mediaId}
              artworkId={artworkId}
              image={image}
              index={index}
              total={images.length}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ImageRow({
  artworkId,
  image,
  index,
  total,
}: {
  artworkId: string;
  image: AdminImage;
  index: number;
  total: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [altEn, setAltEn] = useState(image.altEn ?? "");
  const [altNe, setAltNe] = useState(image.altNe ?? "");
  const [savedAlt, setSavedAlt] = useState(false);

  function run(work: () => Promise<MediaState>) {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="flex gap-5 border-b border-line py-5">
      <FocusPicker
        artworkId={artworkId}
        image={image}
        alt={altEn}
        onError={setError}
      />

      <div className="flex-1 min-w-0 space-y-3">
        <p className="text-xs uppercase tracking-wider text-ink-faint">
          {index === 0 ? "Main photograph" : `Image ${index + 1}`}
          {image.width && image.height && (
            <span className="ml-2 normal-case tracking-normal">
              {image.width} × {image.height}
            </span>
          )}
        </p>

        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor={`alt-en-${image.mediaId}`}>
              Alt (English)
            </label>
            <input
              id={`alt-en-${image.mediaId}`}
              value={altEn}
              onChange={(e) => {
                setAltEn(e.target.value);
                setSavedAlt(false);
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor={`alt-ne-${image.mediaId}`}>
              Alt (Nepali)
            </label>
            <input
              id={`alt-ne-${image.mediaId}`}
              lang="ne-NP"
              value={altNe}
              onChange={(e) => {
                setAltNe(e.target.value);
                setSavedAlt(false);
              }}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const result = await setArtworkImageAltAction(
                  artworkId,
                  image.mediaId,
                  altEn,
                  altNe,
                );
                if (result.ok) setSavedAlt(true);
                return result;
              })
            }
            className="text-ink underline underline-offset-4 disabled:opacity-50"
          >
            Save alt text
          </button>

          {savedAlt && (
            <span role="status" className="text-ink-faint">
              Saved
            </span>
          )}

          <button
            type="button"
            disabled={pending || index === 0}
            onClick={() =>
              run(() => moveArtworkImageAction(artworkId, image.mediaId, "up"))
            }
            className="text-ink-muted hover:text-ink underline underline-offset-4 disabled:opacity-30"
          >
            Move up
          </button>

          <button
            type="button"
            disabled={pending || index === total - 1}
            onClick={() =>
              run(() => moveArtworkImageAction(artworkId, image.mediaId, "down"))
            }
            className="text-ink-muted hover:text-ink underline underline-offset-4 disabled:opacity-30"
          >
            Move down
          </button>

          {/*
            No confirm() dialog: a browser modal blocks the page and the
            original file is kept anyway, so this is recoverable. The label
            says what it does rather than relying on a prompt.
          */}
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(() => removeArtworkImageAction(artworkId, image.mediaId))
            }
            className="text-ink-faint hover:text-danger underline underline-offset-4 disabled:opacity-50"
          >
            Remove from this artwork
          </button>
        </div>
      </div>
    </li>
  );
}

/**
 * Sets where a photograph is cropped from.
 *
 * The site shows one image at several shapes — a 3:4 hero card, a 4:5
 * grid tile, a 96px cart thumbnail — and a centre crop takes the top off
 * a portrait or halves a horizon. Clicking the picture says "keep this
 * part", and the marker shows what is currently kept.
 *
 * The preview is deliberately cropped square with the live focus applied,
 * so an editor sees the consequence of the click rather than having to
 * imagine it. A detected focus is just a starting point; on artwork the
 * detector is wrong often enough that overriding it is routine.
 */
function FocusPicker({
  artworkId,
  image,
  alt,
  onError,
}: {
  artworkId: string;
  image: AdminImage;
  alt: string;
  onError: (message: string | null) => void;
}) {
  const [focus, setFocus] = useState({ x: image.focalX, y: image.focalY });
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function place(event: React.MouseEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;

    const next = {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    };

    setFocus(next);
    setSaved(false);
    onError(null);

    startTransition(async () => {
      const result = await setArtworkImageFocusAction(
        artworkId,
        image.mediaId,
        next.x,
        next.y,
      );
      if (result.error) onError(result.error);
      else setSaved(true);
    });
  }

  const position = `${(focus.x * 100).toFixed(1)}% ${(focus.y * 100).toFixed(1)}%`;

  return (
    <div className="shrink-0 w-28">
      <button
        type="button"
        onClick={place}
        aria-label="Set the crop focus by clicking the subject"
        title="Click the subject to set the crop focus"
        className="relative block w-28 h-28 bg-paper-deep cursor-crosshair"
      >
        <Image
          src={image.thumbUrl ?? image.url}
          alt={alt || "Artwork photograph"}
          fill
          sizes="112px"
          // Cropped square with the live focus, so the click's effect is
          // visible immediately rather than described.
          style={{ objectPosition: position }}
          className="object-cover"
        />

        {/* Where the crop is anchored. */}
        <span
          aria-hidden="true"
          className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-paper shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
          style={{ left: `${focus.x * 100}%`, top: `${focus.y * 100}%` }}
        />
      </button>

      <p className="mt-1 text-[11px] text-ink-faint tabular-nums">
        {pending ? "Saving…" : saved ? "Focus saved" : "Crop focus"}
      </p>
    </div>
  );
}
