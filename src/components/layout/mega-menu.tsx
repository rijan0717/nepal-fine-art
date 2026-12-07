"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

export type MegaLink = {
  label: string;
  /** Localised href, already resolved on the server. */
  href: string;
  lang?: "en" | "ne-NP";
  /** Shown in the preview panel when this link is hovered or focused. */
  preview?: { url: string; blurDataUrl: string | null; focalX: number; focalY: number }[];
};

export type MegaColumn = {
  heading: string;
  links: MegaLink[];
};

/**
 * The navigation panel that opens under a header item.
 *
 * Columns of links on the left, and a preview on the right that follows
 * whichever link is under the cursor or the focus ring. The preview is the
 * point: a gallery's navigation is a list of words for things that are
 * pictures, and showing the picture while somebody reads the word is worth
 * more than any amount of menu copy.
 *
 * HOW IT OPENS, and why it is not hover alone:
 *
 *   - Hover opens it, which is what the design asks for.
 *   - Focus opens it too, so a keyboard reaches everything a mouse does.
 *   - The trigger is a real link to the section. Hover menus that only
 *     open on hover leave touch users nowhere: the first tap on a phone is
 *     a hover, the second is a click, and in between the panel covers what
 *     they were trying to reach. On a touch device the panel is suppressed
 *     and the trigger is simply a link to the page; the mobile menu in the
 *     header carries the same links as a flat list.
 *   - Escape closes it and returns focus to the trigger.
 *   - Leaving with the pointer closes it after a short delay, so crossing a
 *     few pixels of gap on the way to the panel does not shut it.
 *
 * Every link inside is a real link and the panel is plain markup, so a
 * crawler sees the whole structure whether or not anything is hovered.
 */
export function MegaMenu({
  label,
  href,
  columns,
  defaultPreview,
}: {
  label: string;
  href: string;
  columns: MegaColumn[];
  /** Shown before anything is hovered. */
  defaultPreview: MegaLink["preview"];
}) {
  const [open, setOpen] = useState(false);
  // Latches on the first open and stays true, so the preview images
  // below are built once rather than on every open and close.
  const [hasOpened, setHasOpened] = useState(false);
  const [preview, setPreview] = useState(defaultPreview);
  const panelId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLAnchorElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelClose();
    // Long enough to cross the gap between the trigger and the panel,
    // short enough that the panel does not linger over the page.
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  }, [cancelClose]);

  const close = useCallback(() => {
    cancelClose();
    setOpen(false);
    setPreview(defaultPreview);
  }, [cancelClose, defaultPreview]);

  // Escape anywhere inside closes and hands focus back, which is the one
  // keyboard behaviour a disclosure must have.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      trigger.current?.focus();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  useEffect(() => cancelClose, [cancelClose]);

  return (
    <div
      ref={wrapper}
      className="static"
      onPointerEnter={(event) => {
        // Touch "hover" fires once and then stays, which would leave the
        // panel stuck open over the page it is meant to lead to.
        if (event.pointerType === "touch") return;
        cancelClose();
        setHasOpened(true);
        setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "touch") return;
        scheduleClose();
      }}
      onFocus={() => {
        cancelClose();
        setHasOpened(true);
        setOpen(true);
      }}
      onBlur={(event) => {
        // Only when focus has actually left the whole menu, not when it
        // moves between links inside it.
        if (!wrapper.current?.contains(event.relatedTarget as Node)) close();
      }}
    >
      <Link
        ref={trigger}
        href={href}
        aria-expanded={open}
        aria-controls={panelId}
        className={`relative whitespace-nowrap py-1 text-sm font-bold transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:bg-deep after:origin-left after:transition-transform after:duration-250 motion-reduce:after:transition-none ${
          open ? "text-deep after:scale-x-100" : "text-ink hover:text-deep after:scale-x-0"
        }`}
      >
        {label}
      </Link>

      {/*
        Full width, anchored to the header rather than to the trigger: a
        panel this wide hanging off one word would run off the side of the
        screen on a narrow window.
      */}
      <div
        id={panelId}
        aria-hidden={!open}
        inert={!open || undefined}
        className={`absolute inset-x-0 top-full border-b border-line bg-paper shadow-sm transition-[opacity,transform,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          open
            ? "z-50 visible opacity-100 translate-y-0 pointer-events-auto"
            : "z-40 invisible opacity-0 -translate-y-2 pointer-events-none"
        }`}
      >
        <div
          className={`mx-auto w-full max-w-[100rem] px-6 lg:px-12 grid gap-10 py-10 ${
            (preview?.length ?? 0) > 0
              ? columns.length >= 2
                ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]"
                : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
              : columns.length >= 3
                ? "lg:grid-cols-3"
                : columns.length === 2
                  ? "lg:grid-cols-2"
                  : ""
          }`}
        >
          {columns.map((column) => (
            <div key={column.heading}>
              <h2 className="text-xl text-ink mb-4">{column.heading}</h2>
              <ul className="space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      lang={link.lang}
                      onPointerEnter={() => {
                        if (link.preview?.length) setPreview(link.preview);
                      }}
                      onFocus={() => {
                        if (link.preview?.length) setPreview(link.preview);
                      }}
                      onClick={close}
                      className="inline-block text-ink-muted hover:text-ink border-b border-transparent hover:border-ink transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* The preview. Decorative — every piece it shows is reachable
              through the links beside it — so it is hidden from assistive
              technology rather than narrated twice. */}
          {/*
            NOT RENDERED UNTIL THE PANEL HAS BEEN OPENED.

            These are decorative and `aria-hidden`, and the panel they
            sit in is invisible until someone reaches for the menu — but
            they were being written into the HTML of every page on the
            site regardless, with a `srcset` apiece, and described again
            in the RSC payload beside it. Nothing is lost by waiting:
            they cannot be seen, clicked or crawled before the panel
            opens.

            `hasOpened` rather than `open` so they are not torn down and
            rebuilt every time the menu closes.
          */}
          {hasOpened && (preview?.length ?? 0) > 0 && (
            <div aria-hidden="true" className="hidden lg:grid grid-cols-2 gap-4">
              {(preview ?? []).slice(0, 2).map((image) => (
                <div
                  key={image.url}
                  className="relative aspect-square bg-paper-deep overflow-hidden"
                >
                  <Image
                    src={image.url}
                    alt=""
                    fill
                    sizes="240px"
                    placeholder={image.blurDataUrl ? "blur" : undefined}
                    blurDataURL={image.blurDataUrl ?? undefined}
                    className="object-cover"
                    style={{
                      objectPosition: `${image.focalX * 100}% ${image.focalY * 100}%`,
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
