"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LoadIn, LoadInItem, Tap } from "@/components/animations";
import type { HeroArtwork } from "@/lib/artworks/queries";

/**
 * The home-page hero: a wall of work drifting past on a curve.
 *
 * Two things define the look, and both are easy to get wrong.
 *
 * **It is a cylinder, not an arc.** The row sits on the inside of a large
 * drum. The middle of the drum is furthest from the viewer and the ends
 * curl toward them, so edge pieces render TALLER and horizontally squeezed
 * while the middle ones sit smaller and square-on. That is perspective
 * plus `rotateY` — the pieces never tilt in the plane of the screen and
 * never drop down the page, which a 2D rotation would make them do.
 *
 * **It drifts; it does not step.** Nothing is ever "the active slide".
 * No card grows on arrival and there is no pause between movements. The
 * strip moves continuously and the curve stays fixed in space, so each
 * piece is deformed by where it currently IS rather than by its index.
 *
 * That second point is why the transforms are written straight to the DOM
 * from an animation frame rather than held in React state: the geometry
 * changes every frame, and re-rendering a dozen cards sixty times a second
 * to move them a pixel would be absurd. React owns the list; the loop owns
 * the positions.
 */

/** Pixels per second the wall drifts. Slow — it should be noticed, not
 *  watched. */
const DRIFT_PX_PER_SEC = 26;

/** Card size and spacing, in CSS pixels. */
const CARD_W = 250;
const CARD_H = 300;
const GAP = 26;
const STEP = CARD_W + GAP;

/**
 * The drum.
 *
 * `PERSPECTIVE` is the viewer's distance from the screen, `MAX_ANGLE` how
 * far the pieces at the far edges have turned, and `DEPTH` how far the
 * ends curl toward the viewer — which is what makes them render larger.
 */
const PERSPECTIVE = 1150;
const MAX_ANGLE = 42;
const DEPTH = 130;

/**
 * How quickly the strip catches up after a tap, per 60th of a second.
 *
 * Applied through `1 - (1 - EASE) ** (dt * 60)` rather than straight, so
 * the smoothing is the same wherever it runs. A bare `* EASE` per frame
 * is frame-rate dependent: it would glide at the intended speed on a
 * 60Hz screen, twice as fast on a 120Hz one, and crawl on anything
 * throttled. 1 would be instant.
 */
const EASE = 0.1;

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMotion(listener: () => void): () => void {
  const query = window.matchMedia(MOTION_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** The server snapshot is `true`: if we cannot know yet, do not move. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(MOTION_QUERY).matches,
    () => true,
  );
}

export function HeroShowcase({
  artworks,
  mark,
}: {
  artworks: HeroArtwork[];
  /**
   * The emblem, rendered by the server.
   *
   * Passed in rather than imported: `BrandMark` checks the filesystem at
   * module load to decide whether the logo exists, and this component is
   * a client one. Handing it down as markup keeps that check on the
   * server where it belongs — and keeps the hero free to stay
   * interactive.
   */
  mark?: React.ReactNode;
}) {
  const t = useTranslations("hero");
  const locale = useLocale();
  const ne = locale === "ne";
  const reducedMotion = useReducedMotion();

  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  /** Which piece is nearest the centre. Used for the caption only. */
  const [centred, setCentred] = useState(0);

  const viewport = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);

  /** Where the strip has drifted to, and where it is heading. Refs, not
   *  state: these change every frame and must not re-render anything. */
  const offset = useRef(0);
  const target = useRef(0);

  const real = artworks.length;

  /**
   * The strip is the catalogue repeated until it can fill a wide screen.
   *
   * A marquee must have something at both edges at all times. With three
   * photographed pieces and a 2000px display there would otherwise be a
   * hole, so the list is tiled — honest for a drifting wall, and each
   * tile still points at its own artwork.
   */
  const copies = Math.max(2, Math.ceil(10 / Math.max(1, real)));
  const slots = real * copies;
  const loopWidth = slots * STEP;

  const nudge = useCallback(() => {
    target.current += STEP;
  }, []);

  useEffect(() => {
    if (real === 0) return;

    const drifting = !paused && !userPaused && !reducedMotion;

    let frame = 0;
    let last = performance.now();

    const draw = (now: number) => {
      // Clamped, so a backgrounded tab does not leap on return.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (drifting) target.current += DRIFT_PX_PER_SEC * dt;

      // Ease toward the target so a tap glides rather than jumps, while
      // the constant drift keeps moving underneath it.
      const k = 1 - (1 - EASE) ** (dt * 60);
      offset.current += (target.current - offset.current) * k;

      const width = viewport.current?.clientWidth ?? 0;
      const half = width / 2;
      let nearest = 0;
      let nearestDistance = Infinity;

      for (let i = 0; i < slots; i += 1) {
        const element = cards.current[i];
        if (!element) continue;

        // Position on the endless strip, wrapped into one loop and
        // centred, so pieces leaving the left re-enter from the right.
        let x = (i * STEP - offset.current) % loopWidth;
        if (x < 0) x += loopWidth;
        x -= loopWidth / 2;
        x += half;

        const dx = x + CARD_W / 2 - half;
        // -1 at the left edge of the screen, +1 at the right.
        const n = half === 0 ? 0 : Math.max(-1.4, Math.min(1.4, dx / half));

        // Face the centre of the drum, and curl toward the viewer at the
        // ends — which is what makes the edge pieces render taller.
        const angle = -n * MAX_ANGLE;
        const z = Math.abs(n) * DEPTH;

        element.style.transform = `translate3d(${x}px, 0, 0) perspective(${PERSPECTIVE}px) translateZ(${z}px) rotateY(${angle}deg)`;
        // Fades the last sliver, so pieces do not pop in and out.
        element.style.opacity = String(
          Math.max(0, Math.min(1, (1.35 - Math.abs(n)) / 0.35)),
        );

        const distance = Math.abs(dx);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = i % real;
        }
      }

      setCentred((previous) => (previous === nearest ? previous : nearest));

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [paused, userPaused, reducedMotion, slots, loopWidth, real]);

  const heroHeader = (
    <div
      className={`container-page relative text-center ${
        real === 0 ? "py-20 lg:py-28" : "pt-16 lg:pt-20"
      }`}
    >
      {/*
        The emblem, behind the words.

        Decorative in the strictest sense — the gallery's name is in the
        header, the wordmark is inside the mark itself, and the headline
        says what this is — so it is hidden from assistive technology and
        nothing is announced twice.

        `pointer-events-none` matters: at this size it covers the
        headline and the call to action, and a watermark that swallows
        clicks on the one button in the hero is a bug nobody attributes
        to the watermark.

        The opacity is the most it can be while the headline keeps a
        comfortable contrast ratio against paper. Ink on paper is about
        15:1 here, so a mark at this strength costs perhaps a point of
        it under the darkest part of the temple — still far above the
        4.5:1 that large text needs, and the headline is large.
      */}
      {mark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center opacity-[0.16]"
        >
          {mark}
        </div>
      )}

      {/*
        The hero is above the fold on every device, so it animates on load
        rather than on scroll — `whileInView` here would be waiting for a
        scroll that may never come.

        This replaces three hand-written `animate-[hero-enter_…]` classes
        whose 0ms / 100ms / 180ms delays had to be kept in step by hand.
        The LoadIn owns the rhythm now, so reordering the three lines or
        adding a fourth cannot put the sequence out of order.
      */}
      <LoadIn className="relative z-10" stagger={0.1}>
        <LoadInItem direction="up">
          <h1 className="text-4xl md:text-5xl lg:text-6xl leading-tight text-ink max-w-3xl mx-auto">
            {t("headline")}
          </h1>
        </LoadInItem>

        <LoadInItem direction="up">
          <p className="mt-5 text-sm md:text-base text-ink-muted max-w-xl mx-auto">
            {t("subhead")}
          </p>
        </LoadInItem>

        <LoadInItem direction="up">
          <Tap inline className="mt-8">
            <Link
              href="/artworks"
              className="inline-block rounded-lg bg-[#0a0a0a] text-white px-7 py-3 text-sm font-bold hover:bg-[#262626] transition-colors"
            >
              {t("explore")}
            </Link>
          </Tap>
        </LoadInItem>
      </LoadIn>
    </div>
  );

  if (real === 0) {
    return (
      <section
        aria-label={t("headline")}
        className="relative overflow-hidden bg-paper text-ink"
      >
        {heroHeader}
      </section>
    );
  }

  const current = artworks[centred];
  const title = (ne && current.titleNe) || current.titleEn;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("carouselLabel")}
      className="relative overflow-hidden bg-paper text-ink"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {heroHeader}

      {/* Taller than the cards, so the ones curling toward the viewer have
          room to grow without being clipped at the top. */}
      <div
        ref={viewport}
        className="relative mt-12 lg:mt-14 overflow-hidden"
        style={{ height: CARD_H + DEPTH * 0.9 }}
      >
        {/* Tapping the wall moves it on, which is what a touch user
            reaches for. A real button, so it is keyboard reachable and
            announced, rather than a div with a handler. */}
        <button
          type="button"
          onClick={nudge}
          aria-label={t("next")}
          className="absolute inset-0 z-30 w-full cursor-pointer rounded-none focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2"
        >
          <span className="sr-only">{t("next")}</span>
        </button>

        {Array.from({ length: slots }, (_, i) => {
          const artwork = artworks[i % real];
          const cardTitle = (ne && artwork.titleNe) || artwork.titleEn;
          const cardMedium = (ne && artwork.mediumNe) || artwork.mediumEn;
          const alt =
            ((ne && artwork.image?.altNe) || artwork.image?.altEn) ?? "";

          return (
            <div
              key={`${artwork.id}-${i}`}
              ref={(element) => {
                cards.current[i] = element;
              }}
              // Repeats are the same works again, so only the first pass
              // is exposed; the rest would be noise read aloud.
              aria-hidden={i >= real}
              className="absolute left-0 top-1/2 will-change-transform"
              style={{
                width: CARD_W,
                height: CARD_H,
                marginTop: -CARD_H / 2,
                // Placed by the animation frame; this is only the state
                // before the first one runs.
                transform: `translate3d(${i * STEP}px, 0, 0)`,
                transformStyle: "preserve-3d",
              }}
            >
              <div className="relative w-full h-full bg-paper-sunk ring-1 ring-ink/10 shadow-[0_18px_40px_rgba(28,25,23,0.18)]">
                {artwork.image ? (
                  <Image
                    src={artwork.image.url}
                    alt={i < real ? alt : ""}
                    fill
                    sizes="250px"
                    placeholder={artwork.image.blurDataUrl ? "blur" : "empty"}
                    blurDataURL={artwork.image.blurDataUrl ?? undefined}
                    priority={i === 0}
                    draggable={false}
                    style={{
                      objectPosition: `${(artwork.image.focalX * 100).toFixed(1)}% ${(artwork.image.focalY * 100).toFixed(1)}%`,
                    }}
                    className="object-cover select-none"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col justify-between border border-line bg-paper-sunk p-6 text-left select-none">
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-faint">
                      {ne ? "मौलिक कलाकृति" : "Original work"}
                    </span>
                    <div>
                      <p className="font-display text-xl font-bold leading-snug text-ink">
                        {cardTitle}
                      </p>
                      {(cardMedium || artwork.year) && (
                        <p className="mt-2 text-xs text-ink-muted">
                          {[cardMedium, artwork.year].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative z-30 container-page pb-10 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Announced politely, so a screen reader is told what is in
              front of it without being interrupted every few seconds. */}
          <p aria-live="polite" className="text-sm text-ink-muted">
            <Link
              href={{
                pathname: "/artworks/[slug]",
                params: { slug: ne ? current.slugNe : current.slugEn },
              }}
              className="font-bold text-ink underline underline-offset-4 decoration-line hover:decoration-ink"
            >
              {title}
            </Link>
            {(current.mediumEn || current.year) && (
              <span className="text-ink-faint">
                {" · "}
                {[(ne && current.mediumNe) || current.mediumEn, current.year]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </p>

          {/* WCAG 2.2.2: anything moving by itself for more than five
              seconds needs a way to stop it. Hidden when the motion
              preference has already stopped it — nothing to pause. */}
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-pressed={userPaused}
              className="rounded-lg border border-stone-300 bg-paper text-[#0a0a0a] px-4 h-9 text-xs font-medium hover:bg-[#0a0a0a] hover:text-white hover:border-[#0a0a0a] transition-colors"
            >
              {userPaused ? t("play") : t("pause")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
