"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";

/**
 * Upload controls for the featured image and the gallery.
 *
 * Both post through /api/upload and keep their result in a hidden input,
 * so the surrounding form submits as an ordinary form. Nothing here trusts
 * the returned URL beyond displaying it — the server re-checks that every
 * stored path is one it wrote.
 */

type Uploaded = { url: string; alt: string };

async function postImage(file: File): Promise<{ url: string } | { error: string }> {
  const body = new FormData();
  body.append("file", file);

  try {
    const response = await fetch("/api/upload", { method: "POST", body });
    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}))) as { error?: string };
      return { error: detail.error ?? "That image could not be uploaded." };
    }
    return (await response.json()) as { url: string };
  } catch {
    return { error: "That image could not be uploaded." };
  }
}

export function FeaturedImageField({
  name,
  initialUrl,
}: {
  name: string;
  initialUrl?: string | null;
}) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const pick = useCallback(async (file: File) => {
    setError(null);
    setBusy(true);
    const result = await postImage(file);
    setBusy(false);
    if ("error" in result) setError(result.error);
    else setUrl(result.url);
  }, []);

  return (
    <div>
      <p className="block text-xs uppercase tracking-wider text-ink-faint mb-1.5">
        Featured image
      </p>

      <div className="flex items-start gap-4">
        <div className="relative w-36 h-28 shrink-0 border border-line bg-paper-deep">
          {url ? (
            <Image src={url} alt="" fill sizes="144px" className="object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-xs text-ink-faint">
              None
            </span>
          )}
        </div>

        <div className="space-y-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void pick(file);
              event.target.value = "";
            }}
          />

          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="border border-line px-4 py-2 text-sm text-ink hover:border-ink-faint disabled:opacity-50"
          >
            {busy ? "Uploading…" : url ? "Replace" : "Choose image"}
          </button>

          {url && (
            <button
              type="button"
              onClick={() => setUrl("")}
              className="block text-xs text-ink-faint hover:text-danger underline underline-offset-4"
            >
              Remove
            </button>
          )}

          {error && (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          )}
        </div>
      </div>

      <input type="hidden" name={name} value={url} readOnly />
    </div>
  );
}

export function GalleryField({
  name,
  initialJson,
}: {
  name: string;
  initialJson?: string | null;
}) {
  const [items, setItems] = useState<Uploaded[]>(() => {
    if (!initialJson) return [];
    try {
      const parsed = JSON.parse(initialJson) as Uploaded[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      // A malformed value in the database must not stop the editor
      // opening. Starting empty loses the list, which is recoverable;
      // crashing the page is not.
      return [];
    }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(async (files: FileList) => {
    setError(null);
    setBusy(true);

    // Sequential rather than parallel: a dozen 15MB images uploaded at
    // once would have sharp decoding all of them simultaneously.
    const added: Uploaded[] = [];
    for (const file of Array.from(files).slice(0, 20)) {
      const result = await postImage(file);
      if ("error" in result) {
        setError(result.error);
        break;
      }
      added.push({ url: result.url, alt: "" });
    }

    if (added.length) setItems((current) => [...current, ...added]);
    setBusy(false);
  }, []);

  return (
    <div>
      <p className="block text-xs uppercase tracking-wider text-ink-faint mb-1.5">
        Additional images
      </p>

      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff"
        className="sr-only"
        onChange={(event) => {
          if (event.target.files?.length) void addFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="border border-line px-4 py-2 text-sm text-ink hover:border-ink-faint disabled:opacity-50"
      >
        {busy ? "Uploading…" : "Add images"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <ul className="mt-4 space-y-3">
          {items.map((item, index) => (
            <li key={item.url} className="flex items-start gap-3">
              <div className="relative w-20 h-16 shrink-0 border border-line bg-paper-deep">
                <Image src={item.url} alt="" fill sizes="80px" className="object-cover" />
              </div>

              <div className="flex-1 min-w-0">
                <label className="sr-only" htmlFor={`gal-alt-${index}`}>
                  Alt text for image {index + 1}
                </label>
                <input
                  id={`gal-alt-${index}`}
                  value={item.alt}
                  placeholder="Alt text"
                  onChange={(event) =>
                    setItems((current) =>
                      current.map((it, i) =>
                        i === index ? { ...it, alt: event.target.value } : it,
                      ),
                    )
                  }
                  className="w-full border border-line bg-paper px-3 py-1.5 text-sm text-ink"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setItems((current) => current.filter((_, i) => i !== index))
                }
                className="text-xs text-ink-faint hover:text-danger underline underline-offset-4 pt-2"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <input type="hidden" name={name} value={JSON.stringify(items)} readOnly />
    </div>
  );
}
