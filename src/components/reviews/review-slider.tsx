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
 * Reviews, as a slider the visitor drives.
 *
 * SCROLL-SNAP, NOT A TRANSFORM. The track is a real horizontally
 * scrolling list with `snap-x`, so a trackpad swipe, a touch drag, a
 * shift-wheel and the arrow buttons all work, and they all work the
 * same way. Driving a `translateX` by hand gets the buttons working and
 * silently breaks every other way a person moves sideways.
 *
 * IT DOES NOT ADVANCE ON ITS OWN. Testimonials that rotate on a timer
 * are read by nobody: the one you started is gone before you finish it.
 * Everything here moves because someone asked it to.
 *
 * The list is a real `<ul>` and stays keyboard-reachable and readable
 * with the slider inert — a screen reader gets all of the reviews in
 * order, not whichever one is on screen.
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
  const ne = locale === "ne";

  // Which arrows are usable, from the scroll position. Without this the
  // buttons stay lit at both ends and pressing them does nothing, which
  // reads as broken rather than as finished.
  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setAtStart(element.scrollLeft <= 1);
    setAtEnd(element.scrollLeft >= max - 1);
  }, []);

  useEffect(() => {
    measure();
    const element = track.current;
    if (!element) return;

    element.addEventListener("scroll", measure, { passive: true });
    // The track's width changes with the viewport, and so does whether
    // there is anything left to scroll to.
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => {
      element.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [measure]);

  function scrollBy(direction: 1 | -1) {
    const element = track.current;
    if (!element) return;
    // One card, whatever a card currently measures — the layout is
    // responsive and a hard-coded pixel step drifts out of alignment.
    const card = element.firstElementChild as HTMLElement | null;
    const step = card ? card.offsetWidth + 24 : element.clientWidth * 0.8;
    element.scrollBy({ left: step * direction, behavior: "smooth" });
  }

  if (reviews.length === 0) return null;

  const dateFormat = new Intl.DateTimeFormat(ne ? "ne-NP" : "en-GB", {
    year: "numeric",
    month: "long",
  });

  return (
    <div className="relative">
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

      {/* Below the track rather than over it: a card here is text, and an
          arrow sitting on top of a sentence is harder to read past than
          it is to reach. */}
      <div className="mt-4 flex justify-end gap-2">
        <SliderButton
          direction="previous"
          label={ne ? "अघिल्लो समीक्षा" : "Previous reviews"}
          disabled={atStart}
          onClick={() => scrollBy(-1)}
        />
        <SliderButton
          direction="next"
          label={ne ? "अर्को समीक्षा" : "More reviews"}
          disabled={atEnd}
          onClick={() => scrollBy(1)}
        />
      </div>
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
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C2410C]/40 text-[#C2410C] transition-colors hover:border-[#C2410C] hover:bg-[#C2410C] hover:text-white disabled:opacity-30 disabled:hover:border-[#C2410C]/40 disabled:hover:bg-transparent disabled:hover:text-[#C2410C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
