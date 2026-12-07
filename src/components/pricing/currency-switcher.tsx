"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import type { DisplayCurrency } from "@/lib/pricing/rates";
import { setCurrencyAction } from "@/lib/pricing/actions";
import { CurrencyFlag } from "./currency-flag";

/**
 * The currency prices are shown in.
 *
 * IT RELOADS. Choosing a currency writes a cookie on the server and
 * then refreshes, so the page comes back with every price rendered in
 * that currency by the server. The alternative — converting in the
 * browser from a rate table shipped with the HTML — meant the price in
 * the page source was always the rupee one, which is wrong for anything
 * that reads the page without running it.
 *
 * `router.refresh()` rather than `location.reload()`: it re-renders the
 * server components and leaves scroll position, focus and client state
 * alone. Someone changing currency halfway down a gallery page should
 * not be thrown back to the top of it.
 *
 * WHY NOT A NATIVE <select>. It cannot render a flag inside an
 * `<option>`, in any browser. What replaces it is kept to a disclosure,
 * as the account menu is: a button that opens a short list of buttons.
 * Escape closes and returns focus, a click outside closes, focus
 * leaving closes.
 */
export function CurrencySwitcher({
  locale,
  current,
  available,
  className = "",
}: {
  locale: Locale;
  current: DisplayCurrency;
  /** The currencies the bank actually quoted, in switcher order. */
  available: DisplayCurrency[];
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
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

  if (available.length < 2) return null;

  const ne = locale === "ne";
  const label = ne ? "मुद्रा" : "Currency";

  function choose(code: DisplayCurrency) {
    setOpen(false);
    button.current?.focus();
    if (code === current) return;

    startTransition(async () => {
      await setCurrencyAction(code);
      router.refresh();
    });
  }

  return (
    <div
      ref={wrapper}
      className={`relative ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        // Dimmed, not disabled, while the page re-renders: disabling it
        // moves focus out of the control someone is still using.
        className={`flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-bold tracking-wider text-ink transition-colors hover:border-ink ${
          pending ? "opacity-60" : ""
        }`}
      >
        <CurrencyFlag currency={current} />
        {/* ISO codes are Latin in every locale. */}
        <span lang="en">{current}</span>
        <span className="sr-only">
          {" — "}
          {label}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 10 6"
          className={`w-2.5 h-1.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>

      {open && (
        // Opens upwards inside the mobile bottom bar and downwards in the desktop header
        // so the list never overflows or clips off-screen.
        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 md:bottom-auto md:top-full md:mt-2 md:mb-0 md:left-auto md:translate-x-0 md:right-0 w-44 max-h-56 md:max-h-80 overflow-y-auto rounded-lg border border-line bg-paper shadow-[0_12px_32px_rgba(28,25,23,0.14)] py-1 z-50">
          <p className="px-3 py-2 text-xs uppercase tracking-wider text-ink-faint border-b border-line">
            {label}
          </p>
          {available.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => choose(code)}
              aria-pressed={code === current}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-paper-deep ${
                code === current ? "text-ink" : "text-ink-muted"
              }`}
            >
              <CurrencyFlag currency={code} />
              <span lang="en">{code}</span>
              {code === current && (
                <span aria-hidden="true" className="ml-auto text-ink-faint">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
