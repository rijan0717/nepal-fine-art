"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { HeroArtwork } from "@/lib/artworks/queries";

/**
 * The home-page hero: a curved wall of work that slides on its own.
 *
 * Laid out as an arc rather than a flat strip. Each piece is positioned by
 * its distance from the centre — pushed sideways, rotated, dropped and
 * shrunk — so the row reads as the inside of a large circle, the way a
 * hanging wall looks when you stand in the middle of a room.
 *
 * Every card is absolutely positioned and placed by that distance, which
 * means the rotation wraps around with no duplicated markup and no
 * scroll-position maths. Moving on is one state change.
 *
 * THE AUTOPLAY RULES, because an auto-advancing carousel is one of the
 * commonest accessibility failures on the web:
 *
 *   - It stops on hover and on keyboard focus.
 *   - There is a real pause control, because WCAG 2.2.2 requires one for
 *     anything that moves by itself for more than five seconds.
 *   - `prefers-reduced-motion` turns the movement off entirely rather
 *     than merely slowing it.
 *   - Only the centre piece is in the tab order; the rest are inert, so a
 *     keyboard user is not dragged through six links to get past the hero.
 */

/** How long each piece holds the centre. */
const DWELL_MS = 4500;

/**
 * The arc's shape.
 *
 * Every one of these is a function of the SAME distance-from-centre
 * value, and they are all applied in a single `transform` under a single
 * transition. That is what makes the size change travel with the slide
 * rather than after it: a piece grows as it arrives at the centre and
 * shrinks as it leaves, in one motion, with no second animation to fall
 * out of step.
 */
const STEP_PX = 300;
const ROTATE_DEG = 7;
const DROP_PX = 26;

/** How much smaller each step out from the centre is. Large enough that
 *  the growth is legible as movement, not just as a size difference. */
const SHRINK_PER_STEP = 0.1;

/** One duration and one easing for everything that moves. */
const SLIDE_MS = 700;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Pieces further than this from the centre are not rendered — they are
 *  off screen on any plausible display, and rendering them costs layout. */
const VISIBLE_RADIUS = 3;

/**
 * Whether the visitor has asked for less motion.
 *
 * An external store rather than an effect that writes state: the setting
 * lives in the browser, not in React, and reading it into state on mount
 * is the cascading-render pattern React now warns about. The server
 * snapshot is `true` — if we cannot know yet, do not move.
 */
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMotion(listener: () => void): () => void {
  const query = window.matchMedia(MOTION_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(MOTION_QUERY).matches,
    () => true,
  );
}

export function HeroShowcase({ artworks }: { artworks: HeroArtwork[] }) {
  const t = useTranslations("hero");
  const locale = useLocale();
  const ne = locale === "ne";

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const reducedMotion = useReducedMotion();

  const count = artworks.length;

  const go = useCallback(
    (delta: number) => setActive((i) => (i + delta + count) % count),
    [count],
  );

  const autoplay = !paused && !userPaused && !reducedMotion && count > 1;

  useEffect(() => {
    if (!autoplay) return;
    const timer = setInterval(() => setActive((i) => (i + 1) % count), DWELL_MS);
    return () => clearInterval(timer);
  }, [autoplay, count]);

  if (count === 0) return null;

  const current = artworks[active];
  const title = (ne && current.titleNe) || current.titleEn;

  /** Shortest signed distance from the active index, so the arc wraps. */
  function distance(index: number): number {
    const raw = index - active;
    const half = count / 2;
    if (raw > half) return raw - count;
    if (raw < -half) return raw + count;
    return raw;
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("carouselLabel")}
      className="relative overflow-hidden bg-ink text-paper"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          go(1);
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(-1);
        }
      }}
    >
      <div className="mx-auto max-w-7xl px-4 pt-16 lg:pt-20 pb-0 text-center">
        <h1 className="text-4xl md:text-5xl lg:text-6xl leading-tight text-paper max-w-3xl mx-auto">
          {t("headline")}
        </h1>
        <p className="mt-5 text-sm md:text-base text-paper/60 max-w-xl mx-auto">
          {t("subhead")}
        </p>

        <Link
          href="/artworks"
          className="mt-8 inline-block border border-paper/30 px-7 py-3 text-sm text-paper hover:bg-paper hover:text-ink transition-colors"
        >
          {t("explore")}
        </Link>
      </div>

      {/*
        The wall. Fixed height and clipped at the bottom, so the pieces run
        off the edge of the section the way a wall runs past a doorway.

        Clicking anywhere on it moves to the next piece, which is what a
        touch user reaches for first. It is a button rather than a div with
        a handler so it is keyboard reachable and announced as a control.
      */}
      {/*
        Shorter than the cards are tall, deliberately. The wall is clipped
        by the bottom of the section, so the work runs past the edge the
        way a hanging wall runs past a doorway — and the whole hero still
        fits a laptop screen with the caption visible under it.
      */}
      <div className="relative h-[230px] sm:h-[280px] lg:h-[320px] mt-10 lg:mt-12">
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={t("next")}
          className="absolute inset-0 z-30 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="sr-only">{t("next")}</span>
        </button>

        {artworks.map((artwork, index) => {
          const d = distance(index);
          if (Math.abs(d) > VISIBLE_RADIUS) return null;

          const isActive = d === 0;
          const alt =
            ((ne && artwork.image.altNe) || artwork.image.altEn) ?? "";

          return (
            <figure
              key={artwork.id}
              aria-hidden={!isActive}
              className="absolute left-1/2 top-0 w-[220px] sm:w-[260px] lg:w-[300px] origin-top"
              style={{
                // The arc: slide sideways, lean away from centre, and drop
                // further the further out you are. Squaring the drop is
                // what makes it read as a curve rather than a wedge.
                // Slide, lean, drop and shrink — all from `d`, all in one
                // transform. Squaring the drop is what makes the row read
                // as a curve rather than a wedge.
                transform: [
                  `translateX(calc(-50% + ${d * STEP_PX}px))`,
                  `rotate(${d * ROTATE_DEG}deg)`,
                  `translateY(${d * d * DROP_PX}px)`,
                  `scale(${1 - Math.abs(d) * SHRINK_PER_STEP})`,
                ].join(" "),
                zIndex: 20 - Math.abs(d),
                // Fades out over the last step rather than snapping, so a
                // piece leaving the arc goes with the same motion.
                opacity: 1 - Math.abs(d) / (VISIBLE_RADIUS + 0.5),
                // One duration, one easing, everything together.
                transition: reducedMotion
                  ? "none"
                  : `transform ${SLIDE_MS}ms ${EASING}, opacity ${SLIDE_MS}ms ${EASING}`,
              }}
            >
              <div className="relative aspect-[3/4] bg-paper/5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
                <Image
                  src={artwork.image.url}
                  alt={alt}
                  fill
                  sizes="(min-width: 1024px) 300px, (min-width: 640px) 260px, 220px"
                  placeholder={artwork.image.blurDataUrl ? "blur" : "empty"}
                  blurDataURL={artwork.image.blurDataUrl ?? undefined}
                  // Only the first piece is a plausible LCP element.
                  priority={index === 0}
                  draggable={false}
                  // The hero crops hardest of all — a tall 3:4 card from a
                  // landscape original — so the focus matters most here.
                  style={{
                    objectPosition: `${(artwork.image.focalX * 100).toFixed(1)}% ${(artwork.image.focalY * 100).toFixed(1)}%`,
                  }}
                  className="object-cover select-none"
                />
              </div>
            </figure>
          );
        })}
      </div>

      {/* The caption and controls. Below the wall rather than over it, so
          the text never sits on top of a painting. */}
      <div className="relative z-30 mx-auto max-w-7xl px-4 pb-10 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            {/* Announced politely: a visitor using a screen reader is told
                which piece is centred without being interrupted. */}
            <p aria-live="polite" className="text-paper">
              <span className="font-mono text-xs text-paper/50 mr-3 tabular-nums">
                {String(active + 1).padStart(3, "0")} / {String(count).padStart(3, "0")}
              </span>
              <Link
                href={{
                  pathname: "/artworks/[slug]",
                  params: { slug: ne ? current.slugNe : current.slugEn },
                }}
                className="underline underline-offset-4 decoration-paper/30 hover:decoration-paper"
              >
                {title}
              </Link>
            </p>
            {(current.mediumEn || current.year) && (
              <p className="mt-1 text-xs text-paper/50">
                {[
                  (ne && current.mediumNe) || current.mediumEn,
                  current.year,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Control onClick={() => go(-1)} label={t("previous")}>
              ←
            </Control>

            {/* Required by WCAG 2.2.2 for anything that moves on its own.
                Hidden when the motion preference has already stopped it,
                because then there is nothing to pause. */}
            {!reducedMotion && count > 1 && (
              <Control
                onClick={() => setUserPaused((p) => !p)}
                label={userPaused ? t("play") : t("pause")}
                pressed={userPaused}
              >
                {userPaused ? "▶" : "❙❙"}
              </Control>
            )}

            <Control onClick={() => go(1)} label={t("next")}>
              →
            </Control>
          </div>
        </div>
      </div>
    </section>
  );
}

function Control({
  children,
  onClick,
  label,
  pressed,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="border border-paper/25 text-paper/80 w-10 h-10 text-sm hover:bg-paper hover:text-ink transition-colors"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}
