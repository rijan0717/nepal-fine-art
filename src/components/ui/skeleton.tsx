import type { ReactNode } from "react";

/**
 * Loading states, in one place.
 *
 * WHAT A LOADING STATE IS FOR
 *
 * Not "something is happening" — the browser's own tab spinner already
 * says that. It is for holding the SHAPE of the page that is coming, so
 * that the arrival is a fill rather than a jump. A skeleton that matches
 * the real layout removes the shift; a centred spinner guarantees one.
 *
 * WHERE EACH KIND BELONGS
 *
 *   - `loading.tsx` with a skeleton — for a route that cannot render
 *     anything until the server answers: it reads a session, or queries
 *     uncached. The whole admin, the account area, cart and checkout.
 *
 *   - `<Suspense>` with a skeleton — for a dynamic HOLE in a page whose
 *     shell is prerendered. The catalogue pages work this way: the frame
 *     is already in the browser and only the prices, the grid or the
 *     reviews stream in. Putting `loading.tsx` in front of one of those
 *     would replace an instant real shell with a placeholder, which is
 *     slower in every way that matters even though it looks busier.
 *
 *   - A spinner — for an action the reader just took and is waiting on,
 *     inside a button. Never for a page.
 *
 * ACCESSIBILITY
 *
 * Every fallback carries `aria-busy` and one visually hidden line of
 * text. The grey blocks themselves are decoration and are not announced:
 * a screen reader hearing "heading, paragraph, paragraph" for boxes that
 * contain nothing is worse than silence.
 *
 * Motion is not declared here. `globals.css` reduces every animation
 * under `prefers-reduced-motion`, so `animate-pulse` is already safe.
 */

/** One grey block. `className` carries the size, as Tailwind. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`bg-paper-deep ${className}`} />;
}

/**
 * Lines of text.
 *
 * The last line is short, because a paragraph's last line is. It is a
 * small thing and it is the difference between reading as text and
 * reading as a stack of bars.
 */
export function SkeletonText({
  lines = 3,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={`h-3.5 bg-paper-sunk ${
            i === lines - 1 ? "w-3/5" : "w-full"
          }`}
        />
      ))}
    </div>
  );
}

/**
 * The wrapper every fallback uses.
 *
 * `aria-busy` on the region and one polite announcement, rather than
 * each skeleton remembering to do it. `label` is English-only on
 * purpose: a fallback is replaced within a second or so, and awaiting a
 * translation catalogue to render a placeholder would delay the very
 * thing that is meant to appear immediately. Callers that already have
 * their translations pass a translated label in.
 */
export function LoadingShell({
  label = "Loading…",
  className = "",
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className={`animate-pulse ${className}`}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A page heading and its standfirst. */
export function SkeletonHeading({
  width = "w-64",
  standfirst = true,
}: {
  width?: string;
  standfirst?: boolean;
}) {
  return (
    <div className="mb-8">
      <div aria-hidden="true" className={`h-8 ${width} max-w-full bg-paper-deep`} />
      {standfirst && (
        <div
          aria-hidden="true"
          className="mt-3 h-4 w-96 max-w-full bg-paper-sunk"
        />
      )}
    </div>
  );
}

/**
 * A grid of artwork cards.
 *
 * The columns, the gaps and `aspect-[4/5]` are copied from the real
 * grid in `gallery/artwork-grid.tsx`, which renders this rather than
 * keeping a second copy — two placeholders for one grid drift apart,
 * and the drift shows as a jump at exactly the moment the skeleton
 * exists to prevent one.
 *
 * The full-width case only: the real grid narrows to one or two
 * centred columns when it holds fewer than four pieces, and the
 * placeholder cannot know the count before the query answers. Guessing
 * the wide layout is right, because that is what a full page of results
 * looks like and a short list settles upwards rather than pushing the
 * page down.
 */
export function SkeletonCardGrid({ count = 8 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] bg-paper-sunk" />
          <div className="pt-3 space-y-2">
            <div className="h-3 w-20 bg-paper-sunk" />
            <div className="h-5 w-3/4 bg-paper-sunk" />
            <div className="h-3 w-1/2 bg-paper-sunk" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Rows in an admin table or list. */
export function SkeletonRows({
  count = 6,
  height = "h-16",
}: {
  count?: number;
  height?: string;
}) {
  return (
    <div aria-hidden="true" className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${height} border border-line bg-paper`} />
      ))}
    </div>
  );
}

/** Labelled inputs stacked in a column, for any editing screen. */
export function SkeletonForm({ fields = 4 }: { fields?: number }) {
  return (
    <div aria-hidden="true" className="max-w-2xl space-y-6">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i}>
          <div className="h-3 w-28 bg-paper-sunk" />
          <div className="mt-2 h-11 w-full border border-line bg-paper" />
        </div>
      ))}
      <div className="h-11 w-40 bg-paper-deep" />
    </div>
  );
}

/**
 * A spinner, for inside a button the reader has just pressed.
 *
 * The one place a spinner is right: the wait is short, it is attached to
 * the thing that caused it, and there is no layout to hold.
 */
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent align-[-0.125em] ${className}`}
    />
  );
}
