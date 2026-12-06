"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ProtectedImage } from "./protected-image";

export type SlideImage = {
  url: string;
  alt: string;
  blurDataUrl: string | null;
  focalX: number;
  focalY: number;
};

/**
 * A card's photographs, slid smoothly while the pointer rests on the card.
 *
 * The navigation overlay link is passed as `overlay` and rendered INSIDE this
 * container (at `z-10`, below the `z-20` arrows and dots) so pointer-enter
 * and pointer-leave events always fire when hovering anywhere on the card.
 */
export function CardSlideshow({
  images,
  priority = false,
  sizes,
  className = "",
  labels,
  overlay,
}: {
  images: SlideImage[];
  priority?: boolean;
  sizes: string;
  className?: string;
  /** Accessible names for the arrows, in the reader's language. */
  labels: { previous: string; next: string };
  /** Full-card link overlay sitting below arrows/actions. */
  overlay?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(false);
  const firstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loopTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!active || images.length < 2) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (still.matches) return;

    // Advance cleanly shortly after hover begins, then cycle at a steady pace.
    firstTimer.current = setTimeout(() => {
      setIndex((current) => (current + 1) % images.length);
      loopTimer.current = setInterval(() => {
        setIndex((current) => (current + 1) % images.length);
      }, 1350);
    }, 450);

    return () => {
      if (firstTimer.current) clearTimeout(firstTimer.current);
      if (loopTimer.current) clearInterval(loopTimer.current);
      firstTimer.current = null;
      loopTimer.current = null;
    };
  }, [active, images.length]);

  function stop() {
    setActive(false);
    setIndex(0);
  }

  function step(by: number) {
    setActive(false);
    setIndex((current) => (current + by + images.length) % images.length);
  }

  function jumpTo(targetIndex: number) {
    setActive(false);
    setIndex(targetIndex);
  }

  return (
    <div
      className={`absolute inset-0 overflow-hidden ${className}`}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setActive(true);
      }}
      onPointerLeave={stop}
    >
      <div
        className="flex h-full w-full transition-transform duration-600 ease-out motion-reduce:transition-none"
        style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
      >
        {images.map((image, i) => (
          <div key={`${image.url}-${i}`} className="relative h-full w-full shrink-0">
            <ProtectedImage
              src={image.url}
              alt={i === 0 ? image.alt : ""}
              aria-hidden={i === 0 ? undefined : true}
              fill
              sizes={sizes}
              placeholder={image.blurDataUrl ? "blur" : "empty"}
              blurDataURL={image.blurDataUrl ?? undefined}
              priority={i === 0 ? priority : false}
              loading={i === 0 ? undefined : "lazy"}
              focalX={image.focalX}
              focalY={image.focalY}
              className="object-cover"
            />
          </div>
        ))}
      </div>

      {overlay}

      {images.length > 1 && (
        <>
          <Arrow
            direction="previous"
            label={labels.previous}
            onClick={() => step(-1)}
          />
          <Arrow
            direction="next"
            label={labels.next}
            onClick={() => step(1)}
          />

          <div className="absolute bottom-2.5 left-1/2 z-20 -translate-x-1/2 flex gap-1.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            {images.map((image, i) => (
              <button
                key={`${image.url}-${i}`}
                type="button"
                aria-label={`${labels.next} (${i + 1})`}
                onClick={() => jumpTo(i)}
                className={`h-2 w-2 rounded-full transition-all ${
                  i === index ? "bg-paper scale-110" : "bg-paper/45 hover:bg-paper/80"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Arrow({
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
      className={`absolute top-1/2 z-20 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm opacity-0 transition-opacity duration-200 hover:bg-paper group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        previous ? "left-2" : "right-2"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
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
