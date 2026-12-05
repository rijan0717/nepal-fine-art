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
        className={open ? "flex items-center" : "hidden"}
      >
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
          placeholder={ne ? "खोज्नुहोस्…" : "Search…"}
          className="w-44 border-b border-line bg-transparent px-1 py-1 text-sm text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
        />
        <button
          type="submit"
          className="ml-1 text-ink-muted hover:text-ink transition-colors"
        >
          <SearchIcon />
          <span className="sr-only">{label}</span>
        </button>
      </form>

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          className="text-ink-muted hover:text-ink transition-colors"
        >
          <SearchIcon />
          <span className="sr-only">{label}</span>
        </button>
      )}
    </div>
  );
}

/** Inline, as the cart and account icons are. */
function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}
