"use client";

import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import type { SearchResults } from "@/lib/artworks/search";

type Variant = "header" | "inline" | "homepage";

const QUICK_PROMPTS_EN = ["Himalaya", "Patan", "Paintings", "Phewa", "Gouache"];
const QUICK_PROMPTS_NE = ["हिमाल", "पाटन", "चित्रकला", "फेवा", "मौलिक"];

/**
 * Strong, live bilingual search across artworks, categories, themes and places.
 *
 * Fires as soon as 1 letter is typed, ranks prefix/word-start hits first,
 * supports keyboard navigation (ArrowUp/Down/Enter/Escape), and falls back to
 * a full gallery `/artworks?q=` submission without JavaScript.
 */
export function HeaderSearch({
  locale,
  variant = "header",
}: {
  locale: Locale;
  variant?: Variant;
}) {
  const id = useId();
  const listId = useId();
  const router = useRouter();

  const isHeader = variant === "header";
  const isHomepage = variant === "homepage";

  const [expanded, setExpanded] = useState(!isHeader);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const wrapper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const ne = locale === "ne";
  const label = ne ? "कलाकृति खोज्नुहोस्" : "Search artworks";
  const closeLabel = ne ? "खोज बन्द गर्नुहोस्" : "Close search";
  const placeholder = isHomepage
    ? ne
      ? "शीर्षक, स्थान, विषय वा माध्यम टाइप गर्नुहोस् (१ अक्षरबाटै परिणाम)…"
      : "Search by artwork title, place, theme, or medium…"
    : ne
      ? "खोज्नुहोस्…"
      : "Search artworks, places…";

  const allTargets = useMemo(() => {
    if (!results) return [];
    return [
      ...results.artworks.map((a) => ({ href: a.href, id: `art-${a.id}` })),
      ...results.categories.map((c) => ({ href: c.href, id: `cat-${c.id}` })),
      ...results.themes.map((t) => ({ href: t.href, id: `thm-${t.id}` })),
      ...results.places.map((p) => ({ href: p.href, id: `plc-${p.id}` })),
    ];
  }, [results]);

  // Focus input when collapsing header icon expands; close on Escape or outside click.
  useEffect(() => {
    if (isHeader && expanded) {
      input.current?.focus();
    }
  }, [isHeader, expanded]);

  useEffect(() => {
    if (!dropdownOpen && !(isHeader && expanded)) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        if (isHeader) setExpanded(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) {
        setDropdownOpen(false);
        if (isHeader) setExpanded(false);
      }
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [dropdownOpen, expanded, isHeader]);

  // Debounced live fetch from 1 letter typed (`trimmed.length >= 1`).
  useEffect(() => {
    const trimmed = term.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as SearchResults;
        setResults(data);
        setActiveIndex(-1);
        setLoading(false);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setLoading(false);
        }
      }
    }, 90);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, locale]);

  function handleTermChange(next: string) {
    setTerm(next);
    setActiveIndex(-1);
    if (!next.trim()) {
      setResults(null);
      setLoading(false);
      setDropdownOpen(isHomepage);
    } else {
      setLoading(true);
      setDropdownOpen(true);
    }
  }

  function navigateTo(href: string) {
    setDropdownOpen(false);
    if (isHeader) setExpanded(false);
    router.push(href);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (activeIndex >= 0 && allTargets[activeIndex]) {
      navigateTo(allTargets[activeIndex].href);
      return;
    }
    const query = term.trim();
    const galleryBase = locale === "ne" ? "/ne/kalakriti" : "/artworks";
    navigateTo(query ? `${galleryBase}?q=${encodeURIComponent(query)}` : galleryBase);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen || allTargets.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % allTargets.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? allTargets.length - 1 : prev - 1,
      );
    }
  }

  const trimmed = term.trim();
  const showResults = dropdownOpen && trimmed.length >= 1;
  const showQuickPrompts = dropdownOpen && trimmed.length === 0 && isHomepage;
  const galleryAction = locale === "ne" ? "/ne/kalakriti" : "/artworks";

  return (
    <div
      ref={wrapper}
      className={
        isHomepage
          ? "relative mx-auto w-full max-w-2xl"
          : isHeader
            ? "relative flex items-center"
            : "relative w-full"
      }
    >
      <form
        onSubmit={submit}
        action={galleryAction}
        method="get"
        role="search"
        className={
          isHomepage
            ? "flex h-12 w-full items-center gap-3 rounded-full border border-stone-300 bg-white px-5 shadow-[0_10px_30px_rgba(28,25,23,0.06)] transition-all focus-within:border-[#1E2557] focus-within:ring-2 focus-within:ring-[#1E2557]/10"
            : expanded
              ? `flex h-9 items-center gap-2 rounded-full border border-line-strong bg-paper px-3 shadow-[0_6px_18px_rgba(10,10,10,0.06)] transition-colors focus-within:border-ink ${
                  isHeader ? "w-64 lg:w-72" : "w-full"
                }`
              : "hidden"
        }
      >
        <button
          type="submit"
          className="shrink-0 text-ink hover:text-deep transition-colors"
        >
          <SearchIcon className={isHomepage ? "h-5 w-5 text-[#1E2557]" : "h-4 w-4"} />
          <span className="sr-only">{label}</span>
        </button>

        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          ref={input}
          id={id}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={showResults || showQuickPrompts}
          aria-controls={listId}
          aria-autocomplete="list"
          value={term}
          onFocus={() => setDropdownOpen(true)}
          onChange={(event) => handleTermChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`min-w-0 flex-1 appearance-none bg-transparent font-medium text-ink placeholder:text-ink-faint focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden ${
            isHomepage ? "text-base" : "text-sm"
          }`}
        />

        {loading && trimmed.length >= 1 && (
          <span className="text-[11px] text-ink-faint shrink-0">
            {ne ? "खोजिँदै…" : "Searching…"}
          </span>
        )}

        {(trimmed.length > 0 || isHeader) && (
          <button
            type="button"
            onClick={() => {
              if (term) {
                handleTermChange("");
                input.current?.focus();
              } else if (isHeader) {
                setDropdownOpen(false);
                setExpanded(false);
              } else {
                setDropdownOpen(false);
              }
            }}
            aria-label={closeLabel}
            className="shrink-0 rounded-full p-1 text-ink-muted hover:bg-paper-deep hover:text-ink transition-colors"
          >
            <CloseIcon />
          </button>
        )}

        {isHomepage && (
          <button
            type="submit"
            className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-[#1E2557] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#171d45] transition-colors"
          >
            {ne ? "खोज्नुहोस्" : "Search"}
          </button>
        )}
      </form>

      {isHeader && !expanded && (
        <button
          type="button"
          onClick={() => {
            setExpanded(true);
            if (term.trim()) setDropdownOpen(true);
          }}
          aria-expanded={false}
          title={label}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-ink hover:border-line hover:bg-paper-sunk hover:text-deep transition-colors"
        >
          <SearchIcon className="h-[18px] w-[18px]" />
          <span className="sr-only">{label}</span>
        </button>
      )}

      {/* Quick suggestions on focus when homepage search is empty */}
      {showQuickPrompts && (
        <div
          id={listId}
          className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 border border-stone-200 bg-white p-4 shadow-lg"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400 mb-2.5">
            {ne ? "लोकप्रिय खोजहरू" : "Try typing a letter or pick a topic"}
          </p>
          <div className="flex flex-wrap gap-2">
            {(ne ? QUICK_PROMPTS_NE : QUICK_PROMPTS_EN).map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  handleTermChange(sample);
                  input.current?.focus();
                }}
                className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-700 hover:border-[#1E2557] hover:text-[#1E2557] transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live results popover (triggers from 1 letter typed) */}
      {showResults && (
        <div
          id={listId}
          role="listbox"
          className={`z-50 border border-stone-200 bg-white shadow-[0_18px_48px_rgba(17,24,39,0.14)] overflow-hidden ${
            variant === "inline"
              ? "mt-2 w-full"
              : isHeader
                ? "absolute top-[calc(100%+0.5rem)] right-0 w-[min(92vw,34rem)]"
                : "absolute top-[calc(100%+0.5rem)] inset-x-0"
          }`}
        >
          {!results && loading ? (
            <div className="p-5 text-sm text-stone-500">
              {ne ? "खोजिँदै छ…" : `Searching for “${trimmed}”…`}
            </div>
          ) : results &&
            results.artworks.length === 0 &&
            results.categories.length === 0 &&
            results.themes.length === 0 &&
            results.places.length === 0 ? (
            <div className="p-5 text-sm text-stone-600">
              <p>
                {ne
                  ? `“${trimmed}” सँग मिल्ने नतिजा भेटिएन।`
                  : `No matches found for “${trimmed}”.`}
              </p>
              <a
                href={galleryAction}
                className="mt-2 inline-block text-xs font-semibold text-[#1E2557] underline underline-offset-4"
              >
                {ne ? "सबै कलाकृति हेर्नुहोस् →" : "Browse full gallery →"}
              </a>
            </div>
          ) : (
            results && (
              <div className="max-h-[70vh] overflow-y-auto divide-y divide-stone-100">
                {(results.categories.length > 0 ||
                  results.themes.length > 0 ||
                  results.places.length > 0) && (
                  <div className="bg-stone-50/70 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400 mb-2">
                      {ne ? "वर्ग, विषय र स्थान" : "Categories, collections & places"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ...results.categories,
                        ...results.themes,
                        ...results.places,
                      ].map((hit) => {
                        const idx = allTargets.findIndex(
                          (t) => t.id === `${hit.kind === "category" ? "cat" : hit.kind === "theme" ? "thm" : "plc"}-${hit.id}`,
                        );
                        const active = idx === activeIndex;
                        return (
                          <button
                            key={`${hit.kind}-${hit.id}`}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => navigateTo(hit.href)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                              active
                                ? "border-[#1E2557] bg-[#1E2557] text-white"
                                : "border-stone-200 bg-white text-stone-700 hover:border-[#1E2557] hover:text-[#1E2557]"
                            }`}
                          >
                            <span className="font-medium">
                              <HighlightMatch text={hit.label} query={trimmed} />
                            </span>
                            {hit.hint && (
                              <span
                                className={
                                  active
                                    ? "text-white/75 text-[10px]"
                                    : "text-stone-400 text-[10px]"
                                }
                              >
                                · {hit.hint}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {results.artworks.length > 0 && (
                  <div className="py-1.5">
                    <p className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">
                      {ne ? "कलाकृतिहरू" : "Artworks"}
                    </p>
                    <ul>
                      {results.artworks.map((art) => {
                        const idx = allTargets.findIndex(
                          (t) => t.id === `art-${art.id}`,
                        );
                        const active = idx === activeIndex;
                        return (
                          <li key={art.id}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => navigateTo(art.href)}
                              className={`w-full px-4 py-2.5 flex items-center gap-3.5 text-left transition-colors ${
                                active
                                  ? "bg-[#1E2557]/8"
                                  : "hover:bg-stone-50"
                              }`}
                            >
                              <div className="h-12 w-12 shrink-0 overflow-hidden border border-stone-200 bg-stone-100">
                                {art.imageUrl ? (
                                  /* Native img keeps popover instant without Next/Image loader overhead */
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={art.imageUrl}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="h-full w-full grid place-items-center text-[10px] text-stone-400">
                                    Art
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-stone-900">
                                  <HighlightMatch text={art.title} query={trimmed} />
                                </p>
                                <p className="truncate text-xs text-stone-500 mt-0.5">
                                  {[
                                    art.categoryName,
                                    art.placeName,
                                    art.medium,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") ||
                                    (ne ? "मौलिक कलाकृति" : "Gallery artwork")}
                                </p>
                              </div>

                              <div className="shrink-0 text-right">
                                <p className="text-xs font-semibold text-[#1E2557] tabular-nums">
                                  {art.priceNpr !== null
                                    ? `NPR ${art.priceNpr.toLocaleString("en-IN")}`
                                    : ne
                                      ? "अनुरोधमा मूल्य"
                                      : "On request"}
                                </p>
                                <p className="text-[11px] text-stone-400 mt-0.5">
                                  {art.status === "AVAILABLE"
                                    ? ne
                                      ? "उपलब्ध"
                                      : "Available"
                                    : ne
                                      ? "सङ्ग्रहित"
                                      : "Sold"}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                <div className="bg-stone-50 px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-xs text-stone-500 tabular-nums">
                    {results.totalMatches}{" "}
                    {ne ? "नतिजा" : results.totalMatches === 1 ? "match" : "matches"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo(
                        `${galleryAction}?q=${encodeURIComponent(trimmed)}`,
                      )
                    }
                    className="text-xs font-semibold text-[#1E2557] hover:underline underline-offset-4"
                  >
                    {ne
                      ? `ग्यालेरीमा सबै हेर्नुहोस् →`
                      : `See all results in Gallery →`}
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1 || !query) return <>{text}</>;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + query.length);
  const after = text.slice(idx + query.length);

  return (
    <Fragment>
      {before}
      <mark className="bg-[#E2A23B]/30 text-inherit px-0.5 rounded-[2px]">
        {match}
      </mark>
      {after}
    </Fragment>
  );
}

/** Inline, as the cart and account icons are. */
function SearchIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15.2 15.2 4.8 4.8" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}
