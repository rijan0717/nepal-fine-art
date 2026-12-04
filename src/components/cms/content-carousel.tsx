"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

export type CarouselImage = { url: string; alt: string };

/**
 * The images on a post or a page, as one slideshow.
 *
 * The featured image is simply the first slide. Previously the featured
 * image sat at the top and the other images were dumped in a grid under the
 * body, which put them after the thing they illustrate and read as an
 * afterthought — the reader has finished and then finds three more pictures.
 *
 * ACCESSIBILITY, because a carousel is where it is usually abandoned:
 *
 *   - the whole thing is a labelled group with `aria-roledescription`,
 *     so a screen reader announces a carousel rather than a stack of images;
 *   - inactive slides are `aria-hidden` AND removed from the tab order,
 *     which is what stops a keyboard user tabbing into pictures they cannot
 *     see;
 *   - the live region announces "2 of 5" on change, politely;
 *   - the controls are real buttons with text labels, not icons alone;
 *   - there is no autoplay at all. Nothing here moves on its own, so there
 *     is nothing to pause (WCAG 2.2.2) and nothing that slides away from
 *     somebody mid-read.
 *
 * One image means no controls, no counter and no group — just the picture.
 * A carousel of one is a frame with buttons that do nothing.
 */
export function ContentCarousel({
  images,
  label,
}: {
  images: CarouselImage[];
  /** What this set of pictures is, for the group label. */
  label: string;
}) {
  const [index, setIndex] = useState(0);
  const frame = useRef<HTMLDivElement>(null);

  const count = images.length;

  const go = useCallback(
    (next: number) => {
      // Wraps, so "next" on the last slide returns to the first rather
      // than dead-ending on a disabled button.
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  // Arrow keys, but only while the carousel has focus inside it — binding
  // them to the document would steal the arrow keys from the page.
  useEffect(() => {
    const node = frame.current;
    if (!node || count < 2) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        go(index + 1);
      }
    };

    node.addEventListener("keydown", onKeyDown);
    return () => node.removeEventListener("keydown", onKeyDown);
  }, [count, go, index]);

  // Swipe. Pointer events rather than touch events, so a trackpad drag and
  // a pen work as well as a finger.
  const startX = useRef<number | null>(null);

  if (count === 0) return null;

  if (count === 1) {
    const only = images[0];
    return (
      <div className="relative aspect-[3/2] bg-paper-deep mb-10">
        <Image
          src={only.url}
          alt={only.alt}
          fill
          sizes="(min-width: 768px) 768px, 100vw"
          priority
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      ref={frame}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={-1}
      className="mb-10"
    >
      <div
        className="relative aspect-[3/2] bg-paper-deep overflow-hidden touch-pan-y"
        onPointerDown={(event) => {
          startX.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (startX.current === null) return;
          const dx = event.clientX - startX.current;
          startX.current = null;
          // A deliberate threshold: a 10px wobble while reading is not a
          // swipe, and treating it as one makes the page feel unstable.
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => {
          startX.current = null;
        }}
      >
        {images.map((image, i) => (
          <div
            key={image.url}
            aria-hidden={i !== index}
            inert={i !== index ? true : undefined}
            className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${
              i === index ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image
              src={image.url}
              alt={image.alt}
              fill
              sizes="(min-width: 768px) 768px, 100vw"
              // Only the first is eager: the rest are off-screen and
              // loading five images to show one is how a post on a phone
              // in Nepal costs somebody their data.
              priority={i === 0}
              loading={i === 0 ? undefined : "lazy"}
              className="object-cover"
            />
          </div>
        ))}

        {/* Controls over the image, with a scrim so they stay legible on a
            pale photograph. */}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-ink/50 to-transparent p-3">
          <CarouselButton onClick={() => go(index - 1)}>
            <span aria-hidden="true">←</span>
            <span className="sr-only">Previous image</span>
          </CarouselButton>

          <p
            aria-live="polite"
            aria-atomic="true"
            className="text-xs text-paper tabular-nums"
          >
            {index + 1} / {count}
          </p>

          <CarouselButton onClick={() => go(index + 1)}>
            <span aria-hidden="true">→</span>
            <span className="sr-only">Next image</span>
          </CarouselButton>
        </div>
      </div>

      {/* Dots below rather than over the picture: on a small screen they
          collide with the controls, and they are a secondary way in. */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {images.map((image, i) => (
          <button
            key={image.url}
            type="button"
            onClick={() => go(i)}
            aria-current={i === index ? "true" : undefined}
            className={`h-1.5 w-6 transition-colors ${
              i === index ? "bg-ink" : "bg-line hover:bg-ink-faint"
            }`}
          >
            <span className="sr-only">Image {i + 1}</span>
          </button>
        ))}
      </div>

      {images[index].alt && (
        <p className="mt-2 text-xs text-ink-faint">{images[index].alt}</p>
      )}
    </div>
  );
}

function CarouselButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center bg-paper/90 text-ink hover:bg-paper transition-colors"
    >
      {children}
    </button>
  );
}
