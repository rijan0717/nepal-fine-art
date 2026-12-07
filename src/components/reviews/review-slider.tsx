"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { Stars } from "./stars";

export type SliderReview = {
  id: string;
  rating: number;
  body: string;
  author: string;
  createdAt: string;
  /** Rendered under the quote when present — the home page shows which
   *  piece each review is about; a product page already knows. */
  subtitle?: string;
};

/**
 * Reviews, as a horizontal scroll-snap slider that auto-scrolls one card at
 * a time and supports native touch/drag sliding without navigation buttons.
 */
export function ReviewSlider({
  reviews,
  locale,
}: {
  reviews: SliderReview[];
  locale: Locale;
}) {
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef<{ active: boolean; startX: number; scrollLeft: number }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });
  const [hasOverflow, setHasOverflow] = useState(false);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const ne = locale === "ne";

  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return;
    setHasOverflow(element.scrollWidth - element.clientWidth > 4);
  }, []);

  useEffect(() => {
    measure();
    const element = track.current;
    if (!element) return;

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  const scrollByOne = useCallback(() => {
    const element = track.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    if (element.scrollLeft >= max - 4) {
      element.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    const card = element.firstElementChild as HTMLElement | null;
    const step = card ? card.offsetWidth + 24 : element.clientWidth * 0.8;
    element.scrollBy({ left: step, behavior: "smooth" });
  }, []);

  // Auto-advance one review at a time whenever more cards overflow the track.
  useEffect(() => {
    if (!hasOverflow || paused || dragging || reviews.length <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = setInterval(scrollByOne, 3400);
    return () => clearInterval(timer);
  }, [hasOverflow, paused, dragging, reviews.length, scrollByOne]);

  if (reviews.length === 0) return null;

  const dateFormat = new Intl.DateTimeFormat(ne ? "ne-NP" : "en-GB", {
    year: "numeric",
    month: "long",
  });

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <ul
        ref={track}
        onPointerDown={(event) => {
          if (event.pointerType === "touch") return;
          const element = track.current;
          if (!element) return;
          drag.current = {
            active: true,
            startX: event.clientX,
            scrollLeft: element.scrollLeft,
          };
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (!drag.current.active || !track.current) return;
          const delta = event.clientX - drag.current.startX;
          track.current.scrollLeft = drag.current.scrollLeft - delta;
        }}
        onPointerUp={() => {
          drag.current.active = false;
          setDragging(false);
        }}
        onPointerCancel={() => {
          drag.current.active = false;
          setDragging(false);
        }}
        onPointerLeave={() => {
          drag.current.active = false;
          setDragging(false);
        }}
        className={`flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 select-none touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          dragging ? "cursor-grabbing snap-none scroll-auto" : "cursor-grab"
        }`}
      >
        {reviews.map((review) => (
          <li
            key={review.id}
            className="snap-start shrink-0 w-[85%] sm:w-[48%] lg:w-[31%] border border-line bg-paper p-6 transition-transform duration-300 hover:-translate-y-0.5"
          >
            <Stars rating={review.rating} locale={locale} />
            {review.body && (
              <p className="mt-3 text-sm text-ink-muted whitespace-pre-line">
                {review.body}
              </p>
            )}
            <p className="mt-4 text-sm text-ink">{review.author}</p>
            <p className="text-xs text-ink-faint">
              {review.subtitle ? `${review.subtitle} · ` : ""}
              <time dateTime={review.createdAt}>
                {dateFormat.format(new Date(review.createdAt))}
              </time>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
