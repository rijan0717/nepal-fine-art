"use client";

import { useId, useMemo, useState } from "react";

export type GlossaryEntry = {
  slug: string;
  term: string;
  devanagari?: string;
  definition: string;
  /** Language of the definition actually supplied — not of the page. */
  definitionLang: "en" | "ne-NP";
  group: string;
  groupLabel: string;
};

/**
 * The glossary, with a filter.
 *
 * A client component, but every entry is still in the server-rendered HTML:
 * filtering hides rows that are already there rather than fetching anything.
 * That matters because the glossary is a page people arrive at from a search
 * for one word, and a list that only exists after hydration is a list a
 * crawler never sees.
 *
 * The filter matches the romanised term, the Devanagari spelling and the
 * definition, so someone who types "paubha", "पौभा" or "scroll painting"
 * all arrive at the same entry.
 */
export function GlossaryList({
  entries,
  labels,
}: {
  entries: GlossaryEntry[];
  labels: {
    filterLabel: string;
    filterPlaceholder: string;
    noMatch: string;
    clear: string;
    /**
     * Announced when the count changes, e.g. "4 of 23 terms".
     *
     * A template with {shown} and {total} rather than a function. A server
     * component cannot pass a function to a client one — it would have to
     * be serialised and there is nothing to serialise it to — and the
     * server is where the page's copy is chosen.
     */
    counted: string;
  };
}) {
  const [query, setQuery] = useState("");
  const inputId = useId();

  const needle = query.trim().toLowerCase();

  const shown = useMemo(() => {
    if (!needle) return entries;
    return entries.filter((e) =>
      [e.term, e.devanagari ?? "", e.definition]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [entries, needle]);

  // Groups are rebuilt from the filtered list so an emptied group disappears
  // with its heading rather than leaving a heading over nothing.
  const groups = useMemo(() => {
    const out: { group: string; label: string; terms: GlossaryEntry[] }[] = [];
    for (const entry of shown) {
      const last = out[out.length - 1];
      if (last && last.group === entry.group) last.terms.push(entry);
      else out.push({ group: entry.group, label: entry.groupLabel, terms: [entry] });
    }
    return out;
  }, [shown]);

  return (
    <div>
      <div className="mb-10">
        <label
          htmlFor={inputId}
          className="block text-xs uppercase tracking-wider text-ink-faint mb-1.5"
        >
          {labels.filterLabel}
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.filterPlaceholder}
            className="w-full max-w-md border border-line bg-paper px-3 py-2 text-sm text-ink focus-visible:border-accent"
          />
          {needle && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-sm text-ink-muted hover:text-ink transition-colors px-2"
            >
              {labels.clear}
            </button>
          )}
        </div>

        {/* Polite, so a screen reader hears the new count after typing
            stops rather than on every keystroke. */}
        <p aria-live="polite" className="mt-2 text-xs text-ink-faint">
          {needle
            ? labels.counted
                .replace("{shown}", String(shown.length))
                .replace("{total}", String(entries.length))
            : ""}
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
          {labels.noMatch}
        </p>
      ) : (
        <div className="space-y-12">
          {groups.map((group) => (
            <section key={group.group}>
              <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-4">
                {group.label}
              </h2>
              <dl className="border-t border-line">
                {group.terms.map((entry) => (
                  <div
                    key={entry.slug}
                    id={entry.slug}
                    className="border-b border-line py-6 scroll-mt-24"
                  >
                    <dt className="text-xl text-ink">
                      {/* The romanised head word is Latin even on the
                          Nepali page, so it is marked as such. */}
                      <span lang="en">{entry.term}</span>
                      {entry.devanagari && (
                        <span lang="ne-NP" className="text-ink-muted ml-3">
                          {entry.devanagari}
                        </span>
                      )}
                    </dt>
                    <dd
                      lang={entry.definitionLang}
                      className="mt-2 text-ink-muted leading-relaxed"
                    >
                      {entry.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
