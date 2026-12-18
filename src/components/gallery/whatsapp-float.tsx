"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { EASE, SPRING } from "@/components/animations/motion-tokens";

/**
 * The chat button on an artwork page.
 *
 * WHY A FLOATING BUTTON AND NOT ANOTHER LINK IN THE DETAILS COLUMN. The
 * question this answers — "is the frame included?", "can you ship to
 * Sydney?" — arrives halfway down a long page, usually on a phone, and it
 * is the question that stops a sale when there is nowhere to put it. A
 * link below the fold is only found by someone already determined to ask.
 *
 * WHY IT SPEAKS FIRST, AND WHY IT STOPS. A bare green circle is read as a
 * share button as often as a chat one, so it introduces itself once: a
 * bubble opens a couple of seconds in, asks how it can help, and withdraws
 * on its own a few seconds later. It asks nothing, it offers no button to
 * press, and it does not come back for the rest of the visit — the three
 * things this pattern usually gets wrong.
 *
 * Nothing renders when the gallery has no WhatsApp number. See
 * lib/contact/channels.ts: a button that opens an empty chat with nobody
 * costs more than no button.
 */

/** How long after arriving the card introduces itself, in milliseconds. */
const TEASE_AFTER = 2400;

/** How long it stays open before withdrawing, in milliseconds. */
const TEASE_FOR = 6000;

export function WhatsAppFloat({
  href,
  labels,
}: {
  /** A full wa.me link with the opening message already written. */
  href: string;
  labels: {
    /** The accessible name of the circle itself. */
    button: string;
    /** The one line the bubble says on its own, before anybody clicks. */
    greeting: string;
    title: string;
    subtitle: string;
    body: string;
    cta: string;
    close: string;
  };
}) {
  /**
   * Three states, not two.
   *
   * `teaser` is the bubble that opens by itself and withdraws again: one
   * line, no buttons, nothing to dismiss. `panel` is the card somebody
   * asked for by pressing the circle, and it is the only one that offers
   * the link. Collapsing the two into one "open" flag was the first
   * version, and it meant the automatic opening put a call to action in
   * front of a reader who had not asked for one — which is the behaviour
   * everybody hates about this pattern.
   */
  const [mode, setMode] = useState<"idle" | "teaser" | "panel">("idle");
  const open = mode === "panel";
  const panelId = useId();

  /**
   * Whether the automatic introduction has had its turn.
   *
   * A ref and not state: it is read inside the timers and must not cause
   * a render when it changes, and the timers would otherwise be torn down
   * and restarted by their own effect.
   */
  const teased = useRef(false);

  useEffect(() => {
    if (teased.current) return;

    // Somebody who has already met this today does not need to meet it
    // again on the next piece they look at. sessionStorage rather than a
    // cookie: it is a presentation detail, it belongs to this visit only,
    // and it must never travel to the server.
    try {
      if (sessionStorage.getItem("whatsapp-teased") === "1") {
        teased.current = true;
        return;
      }
    } catch {
      // Private mode, or storage blocked. Teasing once more often than
      // intended is a far smaller failure than not rendering at all.
    }

    const show = setTimeout(() => {
      teased.current = true;
      try {
        sessionStorage.setItem("whatsapp-teased", "1");
      } catch {
        /* see above */
      }
      // Never over a panel somebody opened in the meantime.
      setMode((current) => (current === "idle" ? "teaser" : current));
    }, TEASE_AFTER);

    const hide = setTimeout(
      () => setMode((current) => (current === "teaser" ? "idle" : current)),
      TEASE_AFTER + TEASE_FOR,
    );

    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  /**
   * Escape closes it, as it would any other transient panel.
   *
   * Not a focus trap and not `inert` on the rest of the page: this is a
   * disclosure beside a button, not a dialog, and trapping focus in a
   * card that opened on a timer would take the keyboard away from
   * somebody who never asked for it.
   */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMode("idle");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /** A manual open or close ends the automatic behaviour for this visit. */
  const toggle = () => {
    teased.current = true;
    try {
      sessionStorage.setItem("whatsapp-teased", "1");
    } catch {
      /* see above */
    }
    setMode((current) => (current === "panel" ? "idle" : "panel"));
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 print:hidden sm:bottom-8 sm:right-8">
      <AnimatePresence>
        {mode === "teaser" && (
          /*
            The greeting, and nothing else.

            `aria-hidden`, and deliberately: it is decorative duplication
            of the button's own accessible name, it was not asked for, and
            announcing it would interrupt whatever a screen reader was
            already reading out of the page. Pressing the circle is what
            produces the panel, and the panel is announced properly.
          */
          <motion.div
            key="teaser"
            aria-hidden="true"
            initial={{ opacity: 0, x: 16, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 16, scale: 0.96 }}
            transition={{ duration: 0.3, ease: EASE }}
            style={{ transformOrigin: "bottom right" }}
            className="relative mr-1 max-w-[min(17rem,calc(100vw-2.5rem))] rounded-xl bg-paper px-4 py-3 shadow-[0_14px_32px_-14px_rgba(28,25,23,0.45)] ring-1 ring-black/5"
          >
            <span
              className="absolute left-3 top-3 bottom-3 w-1 rounded-full bg-[#25D366]"
              aria-hidden="true"
            />
            <p className="pl-4 text-[0.9375rem] font-semibold leading-snug text-ink">
              {labels.greeting}
            </p>
            {/* The tail, pointing down at the circle. A rotated square
                rather than a border triangle, so it inherits the card's
                own background and ring. */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 right-6 h-3 w-3 rotate-45 bg-paper"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            // The card grows out of the button rather than appearing over
            // it, which is what makes the two read as one control.
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.26, ease: EASE }}
            style={{ transformOrigin: "bottom right" }}
            className="w-[min(19rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl bg-paper shadow-[0_18px_40px_-12px_rgba(28,25,23,0.35)] ring-1 ring-black/5"
          >
            <div className="flex items-start gap-3 bg-[#25D366] px-4 py-3.5 text-white">
              <WhatsAppGlyph className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold leading-tight">
                  {labels.title}
                </p>
                <p className="mt-0.5 text-sm leading-snug text-white/90">
                  {labels.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={toggle}
                aria-label={labels.close}
                className="-mr-1 -mt-1 rounded p-1 text-white/80 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="px-4 py-4">
              <p className="text-sm leading-relaxed text-ink-muted">
                {labels.body}
              </p>
              <a
                href={href}
                // Another application, or another tab. Marked as leaving
                // rather than letting it look like a page on this site.
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMode("idle")}
                className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1da851] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
              >
                <WhatsAppGlyph className="h-4 w-4" />
                {labels.cta}
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The circle and its dot, in a box of their own: the dot is
          positioned against the button, not against the column that also
          holds the teaser card. */}
      <div className="relative">
        <motion.button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={labels.button}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          transition={SPRING}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_24px_-6px_rgba(37,211,102,0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
        >
          {/*
          The halo, and the reason it is a sibling rather than a ring on
          the button: an animated ring would scale the glyph with it. It
          stops once the card has been seen, because a pulse that never
          ends is an advertisement rather than a hint.
        */}
          {!open && (
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-[#25D366]"
              initial={{ opacity: 0.45, scale: 1 }}
              animate={{ opacity: 0, scale: 1.5 }}
              transition={{
                duration: 2,
                ease: "easeOut",
                repeat: 3,
                repeatDelay: 1.2,
              }}
            />
          )}
          <WhatsAppGlyph className="relative h-7 w-7" />
        </motion.button>

        {/*
        The notification dot, OUTSIDE the button.

        It used to sit inside it, and the "1" it draws is rendered text
        however `aria-hidden` it is — which made the button an element
        whose visible text is "1" and whose accessible name is "Chat on
        WhatsApp". axe fails that as a label/content mismatch, and it is
        right to: voice control works by saying what is written on a
        control, and there is nothing to say here. Writing the "1" into
        the label instead would be worse, because it would promise a
        message that does not exist — the dot is an attention mark, not
        a count.

        A sibling pinned to the same corner, with `pointer-events-none`
        so the circle underneath still takes the press.
      */}
        {!open && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 flex h-5 w-5 -translate-y-0.5 translate-x-0.5 items-center justify-center rounded-full bg-danger text-[11px] font-semibold leading-none text-white ring-2 ring-paper"
          >
            1
          </span>
        )}
      </div>
    </div>
  );
}

/* Inline, like the icons in commissions/contact-channels.tsx: two copies
   of one path do not justify an icon dependency on the critical path. */
function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.13-2.9-7A9.82 9.82 0 0 0 12.04 2Zm0 18.02h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.1.81.83-3.03-.2-.31a8.17 8.17 0 0 1-1.25-4.36c0-4.54 3.7-8.23 8.23-8.23 2.2 0 4.26.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.22-8.25 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.65.31-.22.25-.85.84-.85 2.04 0 1.2.87 2.37.99 2.53.12.16 1.71 2.61 4.14 3.66.58.25 1.03.4 1.38.51.58.19 1.11.16 1.53.1.47-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}
