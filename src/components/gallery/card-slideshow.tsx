"use client";

import { useEffect, useRef, useState } from "react";
import { ProtectedImage } from "./protected-image";

export type SlideImage = {
  url: string;
  alt: string;
  blurDataUrl: string | null;
  focalX: number;
  focalY: number;
};

/**
 * A card's other photographs, slid in while the pointer rests on it.
 *
 * WHY SLIDING AND NOT FADING. A painting photographed from three angles
 * cross-fades into a smear — two oil surfaces at 40% opacity read as
 * neither. A slide keeps each photograph whole for the whole time it is
 * on screen, which is the point of showing them.
 *
 * WHY IT ONLY RUNS ON HOVER. A grid of twenty cards each cycling on its
 * own timer is a page that will not sit still to be read. The animation
 * is an answer to "show me more of this one", so it starts when that is
 * asked and stops when the pointer leaves.
 *
 * ACCESSIBILITY. The extra frames are `aria-hidden`: the first image
 * carries the alt text and the rest are the same painting from other
 * angles, so announcing all four would be four ways of saying one thing.
 * The slideshow does not start for a visitor who has asked for reduced
 * motion, and it does not start on a touch device, where there is no
 * hover to end it and the first tap opens the piece anyway.
 */
export function CardSlideshow({
  images,
  priority = false,
  sizes,
  className = "",
  labels,
}: {
  images: SlideImage[];
  priority?: boolean;
  sizes: string;
  className?: string;
  /** Accessible names for the arrows, in the reader's language. */
  labels: { previous: string; next: string };
}) {
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  /**
   * THE OTHER FRAMES ARE NOT IN THE PAGE UNTIL THEY ARE WANTED.
   *
   * This component used to render all four photographs of every card on
   * first paint. A gallery page with twelve cards therefore shipped 48
   * `<img>` elements where 12 were visible — and `next/image` writes a
   * `srcset` of eight candidate URLs per image, so the three hidden
   * frames per card cost more in markup than the visible one did,
   * twice over: once in the HTML and again in the RSC payload beside
   * it. On the home page that was 52 images for 4 distinct photographs.
   *
   * `lazy` loading stops the BYTES being fetched; it does not stop the
   * markup being written, and the markup was the problem. So the extra
   * frames mount on the first hover, focus or arrow press — by which
   * point the visitor has asked to see them.
   */
  const [ready, setReady] = useState(false);
  const frames = ready ? images : images.slice(0, 1);

  useEffect(() => {
    // `ready` as well as `active`: the track cannot advance to a frame
    // that has not been rendered yet.
    if (!active || !ready || images.length < 2) return;

    // Asked for in the OS, so honoured without a toggle on the page.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (still.matches) return;

    timer.current = setInterval(() => {
      setIndex((current) => (current + 1) % images.length);
    }, 1400);

    return () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
  }, [active, ready, images.length]);

  // Back to the first photograph when the pointer leaves, so a grid does
  // not end up a patchwork of whichever frame each card stopped on.
  function stop() {
    setActive(false);
    setIndex(0);
  }

  /**
   * Stepping by hand stops the timer.
   *
   * Someone who has pressed an arrow is reading at their own pace, and a
   * carousel that keeps moving under them is the single most complained
   * about control on the web. `active` stays false until the pointer
   * leaves and returns.
   */
  function step(by: number) {
    // Mounts the rest on the way past, so the first arrow press works
    // rather than sliding to an empty frame.
    setReady(true);
    setActive(false);
    setIndex((current) => (current + by + images.length) % images.length);
  }

  return (
    <div
      className={`absolute inset-0 overflow-hidden ${className}`}
      // `pointer-` rather than `mouse-`: a pen hovers, and a finger does
      // not fire these at all, which is the behaviour wanted here.
      onPointerEnter={(event) => {
        if (event.pointerType === "touch") return;
        setReady(true);
        setActive(true);
      }}
      onPointerLeave={stop}
      // A keyboard user never hovers. Focus landing anywhere inside the
      // card — including on an arrow — mounts the rest, so the arrows
      // are not a control that does nothing the first time it is used.
      onFocusCapture={() => setReady(true)}
    >
      {/* One track, translated by whole widths. Each frame keeps its own
          box, so nothing is ever drawn over anything else. */}
      <div
        className="flex h-full w-full transition-transform duration-700 ease-out motion-reduce:transition-none"
        style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
      >
        {frames.map((image, i) => (
          <div key={image.url} className="relative h-full w-full shrink-0">
            <ProtectedImage
              src={image.url}
              alt={i === 0 ? image.alt : ""}
              aria-hidden={i === 0 ? undefined : true}
              fill
              sizes={sizes}
              placeholder={image.blurDataUrl ? "blur" : "empty"}
              blurDataURL={image.blurDataUrl ?? undefined}
              // Only the first frame is worth the network before anyone
              // has hovered; the rest load lazily, as they are offscreen.
              priority={i === 0 ? priority : false}
              loading={i === 0 ? undefined : "lazy"}
              focalX={image.focalX}
              focalY={image.focalY}
              className="object-cover"
            />
          </div>
        ))}
      </div>

      {/* Arrows, for anyone who would rather step than wait. Hidden
          until the card is hovered or something inside it is focused, so
          a grid of twenty cards is not a grid of forty buttons. They sit
          above the card's link overlay, which is why the figure is not
          inside the anchor — see artwork-card.tsx. */}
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
        </>
      )}

      {/* Which frame, for a piece with more than one. Small enough to
          ignore, present enough to say there is more to see. */}
      {images.length > 1 && (
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        >
          {images.map((image, i) => (
            <span
              key={image.url}
              className={`h-1 w-1 rounded-full transition-colors ${
                i === index ? "bg-paper" : "bg-paper/40"
              }`}
            />
          ))}
        </div>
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
