"use client";

import { useState, type ReactNode } from "react";
import { ProtectedImage } from "./protected-image";
import { resolveArtworkAspectRatio } from "@/lib/media/crop";

export type ViewerImage = {
  id: string;
  url: string;
  thumbUrl: string | null;
  alt: string;
  blurDataUrl: string | null;
  width: number | null;
  height: number | null;
  focalX: number;
  focalY: number;
};

/**
 * One artwork, one large image, a rail of thumbnails beside it, and a
 * toggle between unframed canvas and a museum-framed wall preview.
 */
export function ArtworkViewer({
  images,
  title,
  orientation,
  dimensions,
  overlay,
  labels,
}: {
  images: ViewerImage[];
  title: string;
  orientation?: string | null;
  dimensions?: { widthCm?: number | null; heightCm?: number | null } | null;
  /**
   * Drawn over the top-left of the work.
   *
   * A slot rather than a `badges` prop: this component knows about images
   * and framing, and giving it an opinion about editorial labels would tie
   * it to the catalogue. The card keeps its labels under the title because
   * its two rosettes already claim the image's corners — here the rosettes
   * sit beside the price, so the corner is free.
   */
  overlay?: ReactNode;
  labels: {
    gallery: string;
    view: string;
    previous: string;
    next: string;
    viewInFrame: string;
    viewInCanvas: string;
  };
}) {
  const [index, setIndex] = useState(0);
  const [framed, setFramed] = useState(false);

  const aspectRatio = resolveArtworkAspectRatio(
    orientation,
    images[0],
    dimensions,
  );
  const aspectCss =
    aspectRatio === "4 / 5"
      ? "aspect-[4/5]"
      : aspectRatio === "4 / 3"
        ? "aspect-[4/3]"
        : aspectRatio === "1 / 1"
          ? "aspect-square"
          : "aspect-[4/5]";

  if (images.length === 0) {
    // The placeholder still carries the labels. A piece waiting on
    // photography is exactly the one whose "Best seller" is doing the most
    // work, and dropping them here would lose them altogether.
    return (
      <div
        className={`relative mx-auto w-full max-w-[28rem] ${aspectCss} bg-paper-deep`}
      >
        <Overlay>{overlay}</Overlay>
      </div>
    );
  }

  const active = images[index] ?? images[0];
  const [rw, rh] = aspectRatio
    .split("/")
    .map((part) => Number(part.trim()));
  const ratio = rw > 0 && rh > 0 ? rw / rh : 4 / 5;
  // Cap portrait widths proportionally so tall works stay comfortable beside
  // the details column while locking all gallery images to one fixed ratio.
  const boxMaxWidth =
    ratio < 1 ? `${Math.min(30, Math.max(18, 31 * ratio)).toFixed(2)}rem` : "32rem";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start">
        {images.length > 1 && (
          <ul
            aria-label={labels.gallery}
            className="flex gap-3 overflow-x-auto sm:flex-col sm:overflow-visible sm:w-20 shrink-0"
          >
            {images.map((image, i) => (
              <li key={image.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-current={i === index ? "true" : undefined}
                  className={`relative block h-20 w-20 overflow-hidden border transition-colors ${
                    i === index
                      ? "border-ink"
                      : "border-line hover:border-ink-faint"
                  }`}
                >
                  <ProtectedImage
                    src={image.thumbUrl ?? image.url}
                    alt=""
                    fill
                    sizes="80px"
                    focalX={image.focalX}
                    focalY={image.focalY}
                    className="object-cover"
                  />
                  <span className="sr-only">
                    {labels.view} {i + 1}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex-1 flex flex-col items-center">
          {/* Outer frame wrapper: clean borderless canvas when unframed;
              matte-black museum frame, gold inner liner, archival white mat,
              and gallery wall shadow when framed. */}
          <div
            className={`w-full transition-all duration-300 ${
              framed
                ? "bg-[#151517] p-[14px] sm:p-[18px] shadow-[0_24px_48px_rgba(17,24,39,0.28),0_8px_16px_rgba(17,24,39,0.16)] ring-1 ring-black/80"
                : ""
            }`}
            style={{
              maxWidth: framed ? `calc(${boxMaxWidth} + 4rem)` : boxMaxWidth,
            }}
          >
            <div
              className={`transition-all duration-300 ${
                framed
                  ? "p-[2px] bg-gradient-to-br from-[#e2c275] via-[#b89143] to-[#d9b86c]"
                  : ""
              }`}
            >
              <div
                className={`transition-all duration-300 ${
                  framed
                    ? "bg-white p-2.5 sm:p-3.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.12)]"
                    : ""
                }`}
              >
                <div
                  data-artwork-figure
                  data-framed={framed ? "true" : "false"}
                  className={`relative w-full overflow-hidden bg-paper-deep ${
                    framed ? "ring-1 ring-black/10" : ""
                  }`}
                  style={{
                    aspectRatio,
                  }}
                >
                  <ProtectedImage
                    key={active.id}
                    src={active.url}
                    alt={active.alt || title}
                    fill
                    sizes="(min-width: 1024px) 55vw, 100vw"
                    placeholder={active.blurDataUrl ? "blur" : "empty"}
                    blurDataURL={active.blurDataUrl ?? undefined}
                    focalX={active.focalX}
                    focalY={active.focalY}
                    priority
                    dimWhenUnfocused
                    className="object-cover"
                  />

                  <Overlay>{overlay}</Overlay>

                  {images.length > 1 && (
                    <>
                      <ViewerArrow
                        direction="previous"
                        label={labels.previous}
                        onClick={() =>
                          setIndex((i) => (i - 1 + images.length) % images.length)
                        }
                      />
                      <ViewerArrow
                        direction="next"
                        label={labels.next}
                        onClick={() => setIndex((i) => (i + 1) % images.length)}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setFramed((prev) => !prev)}
              aria-pressed={framed}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors ${
                framed
                  ? "border-[#1E2557] bg-[#1E2557] text-white hover:bg-[#171d45]"
                  : "border-line-strong bg-paper text-ink hover:border-ink hover:bg-paper-sunk"
              }`}
            >
              <FrameIcon framed={framed} />
              <span>{framed ? labels.viewInCanvas : labels.viewInFrame}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The labels drawn over the top-left of the work. Defined once so the
 *  placeholder and the real figure position them identically. */
function Overlay({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div className="absolute top-2 left-2 z-20 flex max-w-[calc(100%-1rem)] flex-wrap gap-1.5">
      {children}
    </div>
  );
}

function FrameIcon({ framed }: { framed: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      {framed ? (
        <rect x="3" y="4" width="14" height="12" rx="0.5" />
      ) : (
        <>
          <rect x="2.5" y="3" width="15" height="14" rx="0.5" />
          <rect x="5.5" y="6" width="9" height="8" rx="0.2" />
        </>
      )}
    </svg>
  );
}

/**
 * One step through the set.
 */
function ViewerArrow({
  direction,
  label,
  onClick,
}: {
  direction: "previous" | "next";
  label: string;
  onClick: () => void;
}) {
  const previous = direction === "previous";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`absolute top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        previous ? "left-3" : "right-3"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={previous ? "m14 6-6 6 6 6" : "m10 6 6 6-6 6"} />
      </svg>
      <span className="sr-only">{label}</span>
    </button>
  );
}
