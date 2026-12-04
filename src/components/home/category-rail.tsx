"use client";

import { useRef } from "react";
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
 * A row of categories that scrolls sideways.
 *
 * CSS scroll-snap does the work, not JavaScript: the row is a real
 * overflow container, so it already scrolls with a trackpad, a touch
 * swipe, a shift-wheel and the keyboard before any script runs. The arrows
 * are an addition for a mouse user on a desktop, where there is no obvious
 * way to scroll a horizontal strip, and they are hidden from assistive
 * technology because the links themselves are the navigation.
 *
 * Every tile is a link to a filtered gallery. A rail of pictures that only
 * looks nice is a carousel; a rail of pictures that each lead somewhere is
 * navigation, and this is the second thing.
 *
 * The count is shown because "Festivals · 12 works" and "Festivals · 1
 * work" are different invitations, and a visitor who clicks into a
 * category with one piece in it learns not to click the next one.
 */
export function CategoryRail({
  items,
  labels,
}: {
  items: RailItem[];
  labels: { previous: string; next: string; works: string };
}) {
  const track = useRef<HTMLUListElement>(null);

  const scrollBy = (direction: 1 | -1) => {
    const node = track.current;
    if (!node) return;
    // Roughly one tile plus its gap, so a press moves by a readable step
    // rather than a fixed pixel count that means different things at
    // different widths.
    const step = node.clientWidth * 0.8;
    node.scrollBy({ left: step * direction, behavior: "smooth" });
  };

  if (items.length === 0) return null;

  return (
    <div className="relative">
      <ul
        ref={track}
        className="flex gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <li
            key={item.href}
            className="snap-start shrink-0 w-[62vw] sm:w-[38vw] lg:w-[22vw] xl:w-[18vw]"
          >
            <Link href={item.href} className="group block">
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
                  // A tone rather than a broken frame: a category can be
                  // real and still be waiting on photography.
                  <div className="absolute inset-0 bg-paper-sunk" />
                )}
              </div>

              <p className="mt-3 text-base text-ink group-hover:text-accent transition-colors">
                <span lang={item.lang}>{item.label}</span>
              </p>
              <p className="text-xs text-ink-faint tabular-nums">
                {labels.works.replace("{n}", String(item.count))}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      {/* Arrows, for a mouse on a desktop. Hidden from assistive
          technology: they scroll a container whose contents are already
          links, so announcing them adds two controls that do nothing a
          screen-reader user needs. */}
      <div aria-hidden="true" className="hidden lg:flex gap-2 mt-5">
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          className="h-9 w-9 border border-line text-ink-muted hover:border-ink hover:text-ink transition-colors"
        >
          ←<span className="sr-only">{labels.previous}</span>
        </button>
        <button
          type="button"
          onClick={() => scrollBy(1)}
          className="h-9 w-9 border border-line text-ink-muted hover:border-ink hover:text-ink transition-colors"
        >
          →<span className="sr-only">{labels.next}</span>
        </button>
      </div>
    </div>
  );
}
