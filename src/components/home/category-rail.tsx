"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";

export type RailItem = {
  label: string;
  lang?: "en" | "ne-NP";
  href: string;
  count: number;
  image: {
    url: string;
    blurDataUrl: string | null;
    focalX: number;
    focalY: number;
  } | null;
};

/**
 * A row of categories that slides on its own.
 *
 * No arrows and no dots: the row moves continuously, and a control that
 * fights an animation is worse than either on its own.
 *
 * HOW IT MOVES. One CSS animation on a track holding the items twice
 * over, translated by half its width — so the second copy arrives exactly
 * where the first began and the loop has no seam. No JavaScript runs per
 * frame, no scroll position is written from a timer, and the browser can
 * keep the whole thing on the compositor.
 *
 * THE SECOND COPY IS `aria-hidden`. It is the same links again; a screen
 * reader that announced both would read the gallery's categories twice,
 * and a keyboard user would tab through them twice.
 *
 * STOPPING IT. Movement that starts on its own and lasts more than five
 * seconds needs a way to stop it (WCAG 2.2.2). Here there are two: the
 * animation pauses while the pointer is over the rail or anything inside
 * it has focus, so reading a label or tabbing to a link holds it still;
 * and under `prefers-reduced-motion` it does not animate at all — the
 * rail becomes an ordinary horizontal scroller, which is also what it
 * degrades to with no CSS animation support.
 */
/**
 * Seconds of travel per tile.
 *
 * A tile at the widest breakpoint is 18vw plus the gap — about 280px on
 * a 1440px screen — so nine seconds apiece is roughly 30px per second.
 * That is deliberately close to the hero's `DRIFT_PX_PER_SEC` of 26:
 * two bands of pictures moving at visibly different speeds on the same
 * page read as a fault rather than as a composition.
 */
const SECONDS_PER_TILE = 9;

export function CategoryRail({
  items,
  labels,
}: {
  items: RailItem[];
  labels: { works: string; work: string };
}) {
  if (items.length === 0) return null;

  const count = (n: number) =>
    (n === 1 ? labels.work : labels.works).replace("{n}", String(n));

  const tiles = (hidden: boolean) =>
    items.map((item) => (
      <li
        key={`${hidden ? "copy" : "original"}-${item.href}`}
        className="shrink-0 w-[62vw] sm:w-[38vw] lg:w-[22vw] xl:w-[18vw]"
      >
        <Link
          href={item.href}
          // The duplicate is decoration, so its links are out of the tab
          // order as well as out of the accessibility tree.
          tabIndex={hidden ? -1 : undefined}
          className="group block"
        >
          <div className="relative aspect-[4/3] bg-paper-deep overflow-hidden">
            {item.image ? (
              <Image
                src={item.image.url}
                alt=""
                fill
                sizes="(min-width: 1280px) 18vw, (min-width: 1024px) 22vw, (min-width: 640px) 38vw, 62vw"
                placeholder={item.image.blurDataUrl ? "blur" : undefined}
                blurDataURL={item.image.blurDataUrl ?? undefined}
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
                style={{
                  objectPosition: `${item.image.focalX * 100}% ${item.image.focalY * 100}%`,
                }}
              />
            ) : (
              // A tone rather than a broken frame: a category can be real
              // and still be waiting on photography.
              <div className="absolute inset-0 bg-paper-sunk" />
            )}
          </div>

          <p className="mt-3 text-base text-ink group-hover:text-accent transition-colors">
            <span lang={item.lang}>{item.label}</span>
          </p>
          {item.count > 0 && (
            <p className="text-xs text-ink-faint tabular-nums">
              {count(item.count)}
            </p>
          )}
        </Link>
      </li>
    ));

  return (
    // `group` so the pause rule can hang off hover and focus-within, and
    // `overflow-x-auto` so the rail is still scrollable by hand when the
    // animation is off.
    <div className="group relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ul
        style={
          {
            "--marquee-duration": `${items.length * SECONDS_PER_TILE}s`,
            // Must match the gap actually set below: the keyframe
            // subtracts half of it to land the loop without a seam.
            "--marquee-gap": "1.25rem",
          } as CSSProperties
        }
        className="marquee-track flex w-max gap-[var(--marquee-gap)] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]"
      >
        {tiles(false)}
        <li aria-hidden="true" className="contents">
          <ul className="contents">{tiles(true)}</ul>
        </li>
      </ul>
    </div>
  );
}
