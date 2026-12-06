"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  attachMediaToArtworkAction,
  cropMediaAssetAction,
  deleteMediaAssetAction,
  uploadMediaLibraryAction,
  type MediaState,
} from "@/lib/media/actions";
import { MAX_EDGE, MAX_UPLOAD_BYTES } from "@/lib/media/constants";
import {
  computeCenteredAspectCrop,
  type NormalizedCrop,
} from "@/lib/media/crop";
import type {
  ArtworkTargetOption,
  MediaLibraryItem,
} from "@/lib/media/queries";
import { Field, FormError, inputClass, labelClass } from "@/components/ui/field";

type CropPreset = "FREE" | "PORTRAIT" | "LANDSCAPE" | "SQUARE";

const PRESET_RATIOS: Record<Exclude<CropPreset, "FREE">, number> = {
  PORTRAIT: 4 / 5,
  LANDSCAPE: 4 / 3,
  SQUARE: 1,
};

export function MediaLibrary({
  items,
  artworks,
  storage,
}: {
  items: MediaLibraryItem[];
  artworks: ArtworkTargetOption[];
  storage: { name: string; durable: boolean };
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [selected, setSelected] = useState<MediaLibraryItem | null>(
    items[0] ?? null,
  );
  const [search, setSearch] = useState("");

  const [uploadState, uploadAction, uploading] = useActionState(
    async (prev: MediaState, fd: FormData) => {
      const res = await uploadMediaLibraryAction(prev, fd);
      if (res.ok) {
        formRef.current?.reset();
        router.refresh();
      }
      return res;
    },
    {},
  );

  const filtered = items.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.altEn?.toLowerCase().includes(q) ?? false) ||
      item.mediaId.toLowerCase().includes(q) ||
      item.usedBy.some((u) => u.title.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-8">
      {!storage.durable && (
        <p role="status" className="border-l-2 border-danger bg-paper p-3 text-sm">
          <span className="text-danger">
            Local disk storage ({storage.name}).
          </span>{" "}
          <span className="text-ink-muted">
            All images are compressed to WebP (max {MAX_EDGE}px).
          </span>
        </p>
      )}

      {/* --- Multi-file Upload Bar --------------------------------------- */}
      <form
        ref={formRef}
        action={uploadAction}
        className="border border-line bg-paper p-5 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-medium text-ink">Upload to Media Library</h2>
            <p className="text-xs text-ink-faint mt-0.5">
              Images are automatically compressed to WebP (max {MAX_EDGE}px) and
              EXIF-stripped.
            </p>
          </div>
        </div>

        <FormError message={uploadState.error} />
        {uploadState.ok && (
          <p
            role="status"
            className="border-l-2 border-available bg-paper-sunk px-3 py-2 text-xs text-ink"
          >
            Compressed and saved to Media Library.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr_1fr_auto] items-end">
          <Field
            label="Image files"
            htmlFor="lib-files"
            hint={`Max ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB per file`}
          >
            <input
              id="lib-files"
              name="files"
              type="file"
              multiple
              required
              accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
              className="block w-full text-sm text-ink file:mr-3 file:rounded-lg file:border file:border-line file:bg-paper-sunk file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-ink"
            />
          </Field>

          <Field label="Crop on upload" htmlFor="lib-orientation">
            <select
              id="lib-orientation"
              name="cropOrientation"
              defaultValue="AUTO"
              className={inputClass}
            >
              <option value="AUTO">Keep original aspect</option>
              <option value="PORTRAIT">Portrait (4:5)</option>
              <option value="LANDSCAPE">Landscape (4:3)</option>
              <option value="SQUARE">Square (1:1)</option>
            </select>
          </Field>

          <Field label="Alt description (optional)" htmlFor="lib-alt">
            <input
              id="lib-alt"
              name="altEn"
              placeholder="e.g. Patan courtyard study"
              className={inputClass}
            />
          </Field>

          <button
            type="submit"
            disabled={uploading}
            className="rounded-lg bg-[#1E2557] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#171d45] transition-colors disabled:opacity-60"
          >
            {uploading ? "Compressing…" : "Upload"}
          </button>
        </div>
      </form>

      {/* --- Grid + Crop & Assign Inspector ------------------------------ */}
      <div className="grid gap-8 xl:grid-cols-[1fr_minmax(0,28rem)] items-start">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-wider text-ink-faint">
              {filtered.length} media item{filtered.length === 1 ? "" : "s"}
            </p>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by artwork or alt text…"
              className="w-full sm:w-64 border border-line bg-paper px-3 py-1.5 text-sm text-ink focus:border-[#1E2557] focus:outline-none"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="border border-line bg-paper p-12 text-center text-sm text-ink-muted">
              No media items match that search.
            </div>
          ) : (
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((item) => {
                const isSelected = selected?.mediaId === item.mediaId;
                return (
                  <button
                    key={item.mediaId}
                    type="button"
                    onClick={() => setSelected(item)}
                    className={`group relative overflow-hidden border bg-paper text-left transition-all ${
                      isSelected
                        ? "border-[#1E2557] ring-2 ring-[#1E2557]/25"
                        : "border-line hover:border-ink-faint"
                    }`}
                  >
                    <div className="relative aspect-square bg-paper-sunk overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.thumbUrl ?? item.url}
                        alt={item.altEn ?? ""}
                        className="h-full w-full object-cover"
                      />
                      {item.usedBy.length > 0 && (
                        <span className="absolute top-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          {item.usedBy.length} artwork{item.usedBy.length === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                    <div className="p-2 text-[11px] text-ink-muted truncate">
                      <span className="block font-medium text-ink truncate">
                        {item.usedBy[0]?.title || item.altEn || item.mediaId}
                      </span>
                      <span className="tabular-nums text-ink-faint">
                        {item.width && item.height
                          ? `${item.width}×${item.height}`
                          : "Image"}
                        {item.bytes > 0 ? ` · ${Math.round(item.bytes / 1024)}KB` : ""}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="xl:sticky xl:top-6">
          {selected ? (
            <MediaInspector
              key={selected.mediaId}
              item={selected}
              artworks={artworks}
              onRefresh={() => router.refresh()}
              onDeleted={() => {
                setSelected(null);
                router.refresh();
              }}
            />
          ) : (
            <div className="border border-line bg-paper p-8 text-center text-sm text-ink-muted">
              Select any image to crop, compress, or assign it to a product.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function MediaInspector({
  item,
  artworks,
  onRefresh,
  onDeleted,
}: {
  item: MediaLibraryItem;
  artworks: ArtworkTargetOption[];
  onRefresh: () => void;
  onDeleted: () => void;
}) {
  const [preset, setPreset] = useState<CropPreset>("PORTRAIT");
  const [crop, setCrop] = useState<NormalizedCrop>(() =>
    item.width && item.height
      ? computeCenteredAspectCrop(item.width, item.height, PRESET_RATIOS.PORTRAIT)
      : { x: 0.1, y: 0.05, width: 0.8, height: 0.9 },
  );
  const [altEn, setAltEn] = useState(item.altEn ?? "");
  const [artworkId, setArtworkId] = useState(artworks[0]?.id ?? "");
  const [makeMain, setMakeMain] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  function applyPreset(next: CropPreset) {
    setPreset(next);
    if (next === "FREE") {
      setCrop({ x: 0, y: 0, width: 1, height: 1 });
      return;
    }
    const ratio = PRESET_RATIOS[next];
    const w = item.width ?? 1000;
    const h = item.height ?? 1000;
    setCrop(computeCenteredAspectCrop(w, h, ratio));
  }

  function onBoxPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: crop.x,
      origY: crop.y,
    };
  }

  function onBoxPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragState.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragState.current.startX) / Math.max(1, rect.width);
    const dy = (e.clientY - dragState.current.startY) / Math.max(1, rect.height);
    const nextX = Math.min(1 - crop.width, Math.max(0, dragState.current.origX + dx));
    const nextY = Math.min(1 - crop.height, Math.max(0, dragState.current.origY + dy));
    setCrop((prev) => ({
      ...prev,
      x: Number(nextX.toFixed(4)),
      y: Number(nextY.toFixed(4)),
    }));
  }

  function onBoxPointerUp() {
    dragState.current = null;
  }

  function handleCropSave(attach: boolean) {
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const res = await cropMediaAssetAction({
        sourceMediaId: item.mediaId,
        sourceUrl: item.url,
        crop,
        altEn,
        attachArtworkId: attach ? artworkId : undefined,
        makeMain,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStatus(
        attach
          ? "Cropped, compressed & attached to artwork."
          : "Cropped & compressed into Media Library.",
      );
      onRefresh();
    });
  }

  function handleAttachOriginal() {
    if (!artworkId) return;
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const res = await attachMediaToArtworkAction(
        artworkId,
        item.mediaId,
        makeMain,
      );
      if (res.error) {
        setError(res.error);
      } else {
        setStatus("Attached image to selected artwork.");
        onRefresh();
      }
    });
  }

  function handleDelete() {
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const res = await deleteMediaAssetAction(item.mediaId);
      if (res.error) {
        setError(res.error);
      } else {
        onDeleted();
      }
    });
  }

  return (
    <div className="border border-line bg-paper p-5 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">
            Crop &amp; Use Image
          </h3>
          <p className="text-xs text-ink-faint mt-0.5 tabular-nums">
            {item.width && item.height ? `${item.width} × ${item.height}px` : ""}
            {item.bytes > 0 ? ` · ${Math.round(item.bytes / 1024)}KB WebP` : ""}
          </p>
        </div>
        {item.usedBy.length === 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={handleDelete}
            className="text-xs text-danger hover:underline underline-offset-4 disabled:opacity-50"
          >
            Delete
          </button>
        )}
      </div>

      {/* Interactive Crop Canvas */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {(["PORTRAIT", "LANDSCAPE", "SQUARE", "FREE"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => applyPreset(mode)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                preset === mode
                  ? "bg-[#1E2557] text-white"
                  : "border border-line bg-paper-sunk text-ink-muted hover:text-ink"
              }`}
            >
              {mode === "PORTRAIT"
                ? "Portrait (4:5)"
                : mode === "LANDSCAPE"
                  ? "Landscape (4:3)"
                  : mode === "SQUARE"
                    ? "Square (1:1)"
                    : "Free"}
            </button>
          ))}
        </div>

        <div
          ref={canvasRef}
          className="relative mx-auto w-full overflow-hidden border border-line bg-stone-900 select-none"
          style={{
            aspectRatio:
              item.width && item.height ? `${item.width} / ${item.height}` : "1 / 1",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.url}
            alt={item.altEn ?? ""}
            draggable={false}
            className="block h-full w-full object-contain pointer-events-none"
          />

          {/* Draggable Crop Box */}
          <div
            onPointerDown={onBoxPointerDown}
            onPointerMove={onBoxPointerMove}
            onPointerUp={onBoxPointerUp}
            className="absolute cursor-move border-2 border-[#E2A23B] shadow-[0_0_0_9999px_rgba(0,0,0,0.52)]"
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.width * 100}%`,
              height: `${crop.height * 100}%`,
            }}
          >
            <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-white tabular-nums">
              Drag to move
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs pt-1">
          <label className="block">
            <span className="text-ink-faint">Width ({Math.round(crop.width * 100)}%)</span>
            <input
              type="range"
              min={15}
              max={100}
              value={Math.round(crop.width * 100)}
              onChange={(e) => {
                const nextW = Math.min(1, Number(e.target.value) / 100);
                setPreset("FREE");
                setCrop((prev) => ({
                  ...prev,
                  width: nextW,
                  x: Math.min(prev.x, 1 - nextW),
                }));
              }}
              className="w-full accent-[#1E2557]"
            />
          </label>
          <label className="block">
            <span className="text-ink-faint">Height ({Math.round(crop.height * 100)}%)</span>
            <input
              type="range"
              min={15}
              max={100}
              value={Math.round(crop.height * 100)}
              onChange={(e) => {
                const nextH = Math.min(1, Number(e.target.value) / 100);
                setPreset("FREE");
                setCrop((prev) => ({
                  ...prev,
                  height: nextH,
                  y: Math.min(prev.y, 1 - nextH),
                }));
              }}
              className="w-full accent-[#1E2557]"
            />
          </label>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="inspect-alt">
          Alt text (English)
        </label>
        <input
          id="inspect-alt"
          value={altEn}
          onChange={(e) => setAltEn(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="space-y-3 border-t border-line pt-4">
        <Field label="Target product (Artwork)" htmlFor="inspect-artwork">
          <select
            id="inspect-artwork"
            value={artworkId}
            onChange={(e) => setArtworkId(e.target.value)}
            className={inputClass}
          >
            {artworks.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.status})
              </option>
            ))}
          </select>
        </Field>

        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <input
            type="checkbox"
            checked={makeMain}
            onChange={(e) => setMakeMain(e.target.checked)}
            className="accent-[#1E2557]"
          />
          Set as main product photograph
        </label>

        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="text-xs text-available font-medium">
            {status}
          </p>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={pending || !artworkId}
            onClick={() => handleCropSave(true)}
            className="rounded-lg bg-[#1E2557] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#171d45] transition-colors disabled:opacity-60"
          >
            {pending ? "Working…" : "Crop & Use on Product"}
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => handleCropSave(false)}
            className="rounded-lg border border-line-strong bg-paper px-3 py-2.5 text-xs font-medium text-ink hover:border-ink transition-colors disabled:opacity-60"
          >
            Save Crop Only
          </button>
        </div>

        <button
          type="button"
          disabled={pending || !artworkId}
          onClick={handleAttachOriginal}
          className="w-full rounded-lg border border-line bg-paper-sunk px-3 py-2 text-xs font-medium text-ink-muted hover:border-ink hover:text-ink transition-colors disabled:opacity-60"
        >
          Use Original Image on Product
        </button>
      </div>
    </div>
  );
}
