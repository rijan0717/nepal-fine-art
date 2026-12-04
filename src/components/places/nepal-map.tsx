"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";

export type MapPin = {
  slug: string;
  name: string;
  /** Language of `name`, so a Nepali name is not announced as English. */
  nameLang: "en" | "ne-NP";
  province: string | null;
  district: string | null;
  artworkCount: number;
  /** Percentage position inside the frame, from `project()`. */
  x: number;
  y: number;
};

/**
 * The map of Nepal, as far as this site honestly has one.
 *
 * Pins are plotted from real coordinates inside Nepal's bounding box, so
 * their positions relative to each other are correct; there is no outline
 * behind them, because an invented border would be worse than none (see
 * `lib/places/geo.ts`).
 *
 * ACCESSIBILITY. The map is an enhancement, not the navigation. Every place
 * on it is also in the list beneath it, which is the version that works with
 * a screen reader, a keyboard, a small screen and a crawler. The pins are
 * still real links and still focusable, and the label for the focused pin is
 * shown rather than relying on hover alone — a hover-only label is invisible
 * to anyone navigating by keyboard or touch.
 */
export function NepalMap({
  pins,
  labels,
}: {
  pins: MapPin[];
  labels: {
    mapLabel: string;
    caption: string;
    /** "{n} works" — a template, not a function: a function cannot cross
     *  from a server component into a client one. */
    works: string;
    listHeading: string;
    all: string;
  };
}) {
  const [active, setActive] = useState<string | null>(null);

  const works = (n: number) => labels.works.replace("{n}", String(n));

  const provinces = Array.from(
    new Set(pins.map((p) => p.province).filter((p): p is string => Boolean(p))),
  ).sort();

  const [province, setProvince] = useState<string | null>(null);
  const shown = province ? pins.filter((p) => p.province === province) : pins;

  return (
    <div>
      {provinces.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <FilterChip
            active={province === null}
            onClick={() => setProvince(null)}
          >
            {labels.all}
          </FilterChip>
          {provinces.map((name) => (
            <FilterChip
              key={name}
              active={province === name}
              onClick={() => setProvince(name)}
            >
              {name}
            </FilterChip>
          ))}
        </div>
      )}

      <div
        role="group"
        aria-label={labels.mapLabel}
        className="relative w-full border border-line bg-paper-deep"
        // Nepal's bounding box is about twice as wide as it is tall, and
        // holding that ratio is what keeps the pin positions meaningful.
        style={{ aspectRatio: "2 / 1" }}
      >
        {/* A faint graticule, so the frame reads as a coordinate space
            rather than as an unfinished picture of the country. */}
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full text-ink-faint/15"
          preserveAspectRatio="none"
          viewBox="0 0 100 50"
        >
          {[25, 50, 75].map((x) => (
            <line
              key={`v${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2="50"
              stroke="currentColor"
              strokeWidth="0.2"
            />
          ))}
          {[12.5, 25, 37.5].map((y) => (
            <line
              key={`h${y}`}
              x1="0"
              y1={y}
              x2="100"
              y2={y}
              stroke="currentColor"
              strokeWidth="0.2"
            />
          ))}
        </svg>

        {shown.map((pin) => {
          const open = active === pin.slug;
          return (
            <div
              key={pin.slug}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            >
              <Link
                href={{ pathname: "/places/[slug]", params: { slug: pin.slug } }}
                onMouseEnter={() => setActive(pin.slug)}
                onMouseLeave={() => setActive((s) => (s === pin.slug ? null : s))}
                onFocus={() => setActive(pin.slug)}
                onBlur={() => setActive((s) => (s === pin.slug ? null : s))}
                className="group block p-2"
              >
                {/* The dot. Padded by the link around it so the touch
                    target is a reasonable size without the mark growing. */}
                <span
                  aria-hidden="true"
                  className={`block h-2.5 w-2.5 rounded-full border transition-transform ${
                    open
                      ? "scale-150 bg-accent border-accent"
                      : "bg-ink border-paper"
                  }`}
                />
                <span className="sr-only">
                  {pin.name}
                  {pin.district ? `, ${pin.district}` : ""} —{" "}
                  {works(pin.artworkCount)}
                </span>
              </Link>

              {open && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-full z-10 -translate-x-1/2 whitespace-nowrap border border-line bg-paper px-2 py-1 text-xs text-ink shadow-sm"
                >
                  <span lang={pin.nameLang}>{pin.name}</span>
                  <span className="text-ink-faint">
                    {" "}
                    · {works(pin.artworkCount)}
                  </span>
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-ink-faint">{labels.caption}</p>

      <h2 className="mt-12 text-xs uppercase tracking-wider text-ink-faint mb-3">
        {labels.listHeading}
      </h2>
      <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 border-t border-line pt-4">
        {shown.map((pin) => (
          <li key={pin.slug}>
            <Link
              href={{ pathname: "/places/[slug]", params: { slug: pin.slug } }}
              className="group flex items-baseline justify-between gap-3 py-1"
            >
              <span
                lang={pin.nameLang}
                className="text-ink-muted group-hover:text-ink transition-colors"
              >
                {pin.name}
              </span>
              <span className="text-xs tabular-nums text-ink-faint">
                {pin.artworkCount}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`border px-3 py-1.5 text-sm transition-colors ${
        active
          ? "border-ink bg-ink text-paper"
          : "border-line text-ink-muted hover:border-ink-faint hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
