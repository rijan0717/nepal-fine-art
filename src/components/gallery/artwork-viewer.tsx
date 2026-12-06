"use client";

import { useState } from "react";
import { ProtectedImage } from "./protected-image";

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
 * One artwork, one large image, a rail of thumbnails beside it.
 *
 * The page used to stack every photograph vertically, which meant a piece
 * with four images pushed its own price and its "add to cart" a screen and
 a half down. Now the detail column stays beside the work and the other
 * views are one click away.
 *
 * The thumbnails are real buttons in a labelled list, so the set is
 * reachable by keyboard and announced as a set; the large image carries
 * the alt text and the thumbnails do not, because repeating it five times
 * is five times the noise for no extra information.
 *
 * `ProtectedImage` throughout, and `dimWhenUnfocused` only on the large
 * one: the thumbnails are too small to be worth anything to a copier, and
 * dimming a strip of them when the tab blurs is just distracting.
 */
export function ArtworkViewer({
  images,
  title,
  labels,
}: {
  images: ViewerImage[];
  title: string;
  labels: { gallery: string; view: string; previous: string; next: string };
}) {
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div
        className="mx-auto w-full max-w-[30rem] max-h-[34rem] aspect-[4/5] bg-paper-deep"
        aria-hidden="true"
      />
    );
  }

  const active = images[index] ?? images[0];

  return (
    <div className="flex flex-col-reverse gap-4 sm:flex-row">
      {images.length > 1 && (
        <ul
          aria-label={labels.gallery}
          // Horizontal under the image on a phone, a vertical rail beside
          // it from `sm` up — the shape each screen has room for.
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

      <div
        data-artwork-figure
        className="relative mx-auto w-full max-w-[34rem] max-h-[36rem] flex-1 bg-paper-deep"
        style={{
          aspectRatio:
            active.width && active.height
              ? `${active.width} / ${active.height}`
              : "4 / 5",
        }}
      >
        <ProtectedImage
          // Keyed on the image, so switching replaces the element rather
          // than re-pointing one `src` and showing the old photograph
          // stretched to the new aspect ratio for a frame.
          key={active.id}
          src={active.url}
          alt={active.alt || title}
          fill
          sizes="(min-width: 1024px) 55vw, 100vw"
          placeholder={active.blurDataUrl ? "blur" : "empty"}
          blurDataURL={active.blurDataUrl ?? undefined}
          priority
          dimWhenUnfocused
          className="object-contain"
        />

        {/*
          Arrows over the image, as well as the thumbnail rail.

          The rail is the better control — it shows what you are choosing
          between — but it is off to the side, and someone whose attention
          is on the painting looks for a way forward on the painting. Both
          drive the same index, so they cannot disagree.
        */}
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
  );
}

/**
 * One step through the set.
 *
 * Always visible here, unlike the card slideshow, where they appear on
 * hover: this is the page about this painting, there is room, and a
 * control that only exists while the mouse is over it is no control at
 * all on a touch screen.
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
