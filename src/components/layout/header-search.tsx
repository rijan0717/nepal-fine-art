"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

/**
 * Search, from the header.
 *
 * A REAL FORM, not a JS-only control. It submits to the gallery page
 * with `?q=`, which means the result is a URL a visitor can bookmark,
 * share and reload, and the back button behaves. The router push below
 * is an enhancement over that, not the mechanism.
 *
 * IT COLLAPSES TO AN ICON. The header already carries five navigation
 * items, a currency switcher, a cart, an account menu, a language
 * switcher and a button; a permanently open text field would be the
 * widest thing in it and the least used. The icon expands on click and
 * closes on Escape or on clicking away, like the menus beside it.
 *
 * Submitting an empty box goes to the unfiltered gallery rather than
 * `?q=`, because an empty search is a request to see everything.
 */
export function HeaderSearch({ locale }: { locale: Locale }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const wrapper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const ne = locale === "ne";
  const label = ne ? "कलाकृति खोज्नुहोस्" : "Search artworks";
  const closeLabel = ne ? "खोज बन्द गर्नुहोस्" : "Close search";

  // Focus the field when it opens, close on Escape or a click away.
  useEffect(() => {
    if (!open) return;
    input.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = term.trim();
    router.push(
      query
        ? { pathname: "/artworks", query: { q: query } }
        : { pathname: "/artworks" },
    );
    setOpen(false);
  }

  return (
    <div ref={wrapper} className="relative flex items-center">
      {/* `hidden` rather than unmounted while closed: the form is then
          still in the DOM for anything that submits without the script,
          and the field keeps what was typed if it is reopened. */}
      <form
        onSubmit={submit}
        action="/artworks"
        method="get"
        role="search"
        className={
          open
            ? "flex h-9 w-60 items-center gap-2 rounded-full border border-line-strong bg-paper px-3 shadow-[0_6px_18px_rgba(10,10,10,0.06)] transition-colors focus-within:border-ink"
            : "hidden"
        }
      >
        <button
          type="submit"
          className="shrink-0 text-ink hover:text-deep transition-colors"
        >
          <SearchIcon className="h-4 w-4" />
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
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={ne ? "खोज्नुहोस्…" : "Search artworks…"}
          className="min-w-0 flex-1 appearance-none bg-transparent text-sm font-medium text-ink placeholder:text-ink-faint focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />

        <button
          type="button"
          onClick={() => {
            if (term) {
              setTerm("");
              input.current?.focus();
            } else {
              setOpen(false);
            }
          }}
          aria-label={closeLabel}
          className="shrink-0 rounded-full p-0.5 text-ink-muted hover:bg-paper-deep hover:text-ink transition-colors"
        >
          <CloseIcon />
        </button>
      </form>

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          title={label}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-ink hover:border-line hover:bg-paper-sunk hover:text-deep transition-colors"
        >
          <SearchIcon className="h-[18px] w-[18px]" />
          <span className="sr-only">{label}</span>
        </button>
      )}
    </div>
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
