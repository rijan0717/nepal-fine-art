import type { ReactNode } from "react";

/**
 * A collapsible section.
 *
 * Native `<details>` and `<summary>`, not a React accordion. That is the
 * whole point: it opens and closes with no JavaScript at all, it is
 * keyboard operable and announced correctly in every screen reader without
 * a line of ARIA, the browser's own find-in-page can open it to show a
 * match, and it costs nothing in the bundle.
 *
 * The chevron is CSS driven off `[open]`, so the state cannot disagree
 * with the marker — which is the usual bug in a hand-built accordion.
 *
 * `defaultOpen` rather than a controlled `open`: the first section on a
 * product page should be open, and after that it is the reader's business
 * which ones they leave open, not the component's.
 */
export function Disclosure({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm uppercase tracking-wider text-ink-faint transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden="true"
          className="shrink-0 text-base leading-none transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
        >
          +
        </span>
      </summary>

      <div className="pb-6 text-sm text-ink-muted leading-relaxed group-open:animate-[fade-slide-down_260ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none">
        {children}
      </div>
    </details>
  );
}
