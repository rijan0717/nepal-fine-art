"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/routing";
import { Collapse } from "@/components/animations";
import type { FaqItem } from "@/lib/faq/queries";

/**
 * The FAQ, as questions you open and close.
 *
 * EVERY ANSWER IS IN THE DOM, always. The closed state is a collapsed
 * grid row, not `display: none` and not conditional rendering: this
 * page carries FAQPage structured data and is written to be quoted by
 * search and answer engines, and content that only exists after a click
 * is content they may not see. Collapsing is a visual state here, which
 * is also why find-in-page still matches a closed answer.
 *
 * WHY NOT <details>, which the rest of the site uses. `<details>` is
 * the better element — it needs no JavaScript and no ARIA — but it
 * cannot be animated open and closed in browsers that lack
 * `interpolate-size`, and an animated open was the requirement. The
 * trade is paid for with real `aria-expanded` / `aria-controls` wiring
 * and a `<button>`, so what is lost is the no-JavaScript case, not the
 * accessibility.
 *
 * The animation is a `grid-template-rows` transition from `0fr` to
 * `1fr`, which animates to the content's natural height — the one
 * technique that does not require measuring the element or hard-coding
 * a max-height that clips a long answer.
 */
export function FaqAccordion({
  items,
  locale,
}: {
  items: FaqItem[];
  locale: Locale;
}) {
  // A set, not an index: these open independently. Someone comparing
  // the shipping answer with the returns answer should not have the
  // first one shut in their face when they open the second.
  const [open, setOpen] = useState<Set<string>>(new Set());
  const ne = locale === "ne";

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const allOpen = open.size === items.length && items.length > 0;

  return (
    <div>
      {/* One control for the whole list. Opening eight answers one at a
          time to read them all, or shutting them to find your place
          again, is the commonest thing people do to an FAQ. */}
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() =>
            setOpen(allOpen ? new Set() : new Set(items.map((i) => i.id)))
          }
          className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted hover:text-ink transition-colors"
        >
          {allOpen
            ? ne
              ? "सबै बन्द गर्नुहोस्"
              : "Collapse all"
            : ne
              ? "सबै खोल्नुहोस्"
              : "Expand all"}
        </button>
      </div>

      <dl className="border-t border-line">
        {items.map((item) => {
          const isOpen = open.has(item.id);
          const panelId = `faq-panel-${item.id}`;
          const buttonId = `faq-button-${item.id}`;

          return (
            <div key={item.id} className="border-b border-line">
              {/* The <dt> carries the button rather than being one, so
                  the definition-list semantics survive. */}
              <dt>
                <button
                  id={buttonId}
                  type="button"
                  onClick={() => toggle(item.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between gap-6 py-5 text-left transition-colors hover:text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="text-xl text-ink">{item.question}</span>
                  <PlusMinus open={isOpen} />
                </button>
              </dt>

              {/* Was a `0fr`/`1fr` grid-rows transition, which animated
                  correctly in both directions but left the closed panel
                  in the document — so the answers were still reachable
                  by Tab and still read aloud while collapsed. Collapse
                  unmounts them once the exit has played, and animates
                  the same measured-height movement. */}
              {/* The id stays inside the <dd>, which is always in the
                  document, so the button's aria-controls never points at
                  a node that has been animated away. */}
              {/* `role="region"` sits on the div, NOT on the <dd>: a role
                  replaces an element's implicit one, so a <dd role="region">
                  is no longer a <dd> to anything reading the tree, and the
                  <dl> is then a definition list whose children are not
                  terms and definitions. axe fails it, and so would a
                  screen reader announcing the list. */}
              <dd>
                <div id={panelId} role="region" aria-labelledby={buttonId}>
                  <Collapse open={isOpen}>
                    <p className="pb-6 pr-10 leading-relaxed text-ink-muted">
                      {item.answer}
                    </p>
                  </Collapse>
                </div>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/**
 * Plus when closed, minus when open.
 *
 * Two lines, one of which rotates to meet the other — so the shape
 * itself carries the state and there is nothing to keep in sync. The
 * button's `aria-expanded` is what is announced; this is decoration.
 */
function PlusMinus({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative mt-1 h-4 w-4 shrink-0 text-ink-faint"
    >
      <span className="absolute left-0 top-1/2 h-px w-4 -translate-y-1/2 bg-current" />
      <span
        className={`absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-current transition-transform duration-300 motion-reduce:transition-none ${
          open ? "rotate-90" : "rotate-0"
        }`}
      />
    </span>
  );
}
