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
 * Reviews, as a horizontal scroll-snap slider that auto-slides one card at a
 * time when there are more reviews than fit on screen, pausing on hover/focus.
 */
export function ReviewSlider({
  reviews,
  locale,
}: {
  reviews: SliderReview[];
  locale: Locale;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [paused, setPaused] = useState(false);
  const ne = locale === "ne";

  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setHasOverflow(max > 4);
    setAtStart(element.scrollLeft <= 1);
    setAtEnd(element.scrollLeft >= max - 1);
  }, []);

  useEffect(() => {
    measure();
    const element = track.current;
    if (!element) return;

    element.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => {
      element.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [measure]);

  const scrollByOne = useCallback((direction: 1 | -1) => {
    const element = track.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    if (direction === 1 && element.scrollLeft >= max - 2) {
      element.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    if (direction === -1 && element.scrollLeft <= 2) {
      element.scrollTo({ left: max, behavior: "smooth" });
      return;
    }
    const card = element.firstElementChild as HTMLElement | null;
    const step = card ? card.offsetWidth + 24 : element.clientWidth * 0.8;
    element.scrollBy({ left: step * direction, behavior: "smooth" });
  }, []);

  // Auto-advance one review at a time whenever more cards overflow the track.
  useEffect(() => {
    if (!hasOverflow || paused || reviews.length <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = setInterval(() => {
      scrollByOne(1);
    }, 4000);

    return () => clearInterval(timer);
  }, [hasOverflow, paused, reviews.length, scrollByOne]);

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
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <ul
        ref={track}
        className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {reviews.map((review) => (
          <li
            key={review.id}
            className="snap-start shrink-0 w-[85%] sm:w-[48%] lg:w-[31%] border border-line bg-paper p-6"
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

      {hasOverflow && (
        <div className="mt-4 flex items-center justify-end gap-2">
          <SliderButton
            direction="previous"
            label={ne ? "अघिल्लो समीक्षा" : "Previous reviews"}
            disabled={atStart && reviews.length <= 1}
            onClick={() => scrollByOne(-1)}
          />
          <SliderButton
            direction="next"
            label={ne ? "अर्को समीक्षा" : "More reviews"}
            disabled={atEnd && reviews.length <= 1}
            onClick={() => scrollByOne(1)}
          />
        </div>
      )}
    </div>
  );
}

function SliderButton({
  direction,
  label,
  disabled,
  onClick,
}: {
  direction: "previous" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const previous = direction === "previous";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-300 text-[#0a0a0a] transition-colors hover:border-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white disabled:opacity-30 disabled:hover:border-stone-300 disabled:hover:bg-transparent disabled:hover:text-[#0a0a0a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
