"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * The thread across the top of the page, between the click and the page.
 *
 * WHY THIS EXISTS ALONGSIDE THE SKELETONS
 *
 * `loading.tsx` answers a click the instant it happens — but only on the
 * routes that have one, and those are the routes that cannot render
 * without the server: cart, checkout, account, the admin. The storefront
 * is the other half: prerendered shells that deliberately have no
 * `loading.tsx`, because one would replace an instant real shell with a
 * placeholder. On a warm prefetch those arrive in a frame and need
 * nothing. On a cold one — a first visit, a phone on a slow connection, a
 * link the viewport never got near enough to prefetch — the click lands
 * on a page that sits perfectly still for a second or two, and a visitor
 * who is given nothing clicks again.
 *
 * So: not a replacement for a skeleton, and never shown where a skeleton
 * is doing the job. It covers the window a skeleton cannot reach.
 *
 * WHY IT WAITS BEFORE SHOWING ANYTHING
 *
 * Most navigations here are prefetched and commit in well under 150ms,
 * and a bar that flashes up and vanishes on every single click is worse
 * than no bar at all — it makes a fast site look like it is struggling.
 * The delay means the reader only ever sees this when there was genuinely
 * something to wait for.
 *
 * WHY IT LISTENS AT THE DOCUMENT RATHER THAN SITTING INSIDE EACH LINK
 *
 * Next's own `useLinkStatus` is the per-link answer, and it is the better
 * one where a hint belongs beside the thing that was pressed. But it has
 * to be rendered as a descendant of every `<Link>` it reports on, and the
 * storefront's links are everywhere: the header, the mega menu, the
 * drawer, every card, the pagination, the footer. One listener on the
 * document covers all of them, including plain `<a>`, and does not ask
 * the next person who adds a link to remember anything.
 *
 * Programmatic navigations have no click to overhear, so those call
 * `startRouteProgress()` themselves — the search box and the language
 * switcher do.
 *
 * WHY IT IS SILENT TO A SCREEN READER
 *
 * The bar is `aria-hidden`. A screen reader already announces the new
 * page when it arrives, and the routes that make a reader wait announce
 * their own "Loading…" from `LoadingShell`. Saying "loading" at every
 * click on top of that is noise, not information.
 */

/** Dispatched on `window` to start the bar for a navigation with no click. */
export const ROUTE_PROGRESS_EVENT = "routeprogress:start";

/**
 * Start the bar by hand, for a `router.push` the document never sees as a
 * click. Safe to call from anywhere; does nothing on the server.
 */
export function startRouteProgress(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ROUTE_PROGRESS_EVENT));
}

/** Long enough that a prefetched page never flashes a bar. */
const APPEAR_AFTER_MS = 150;

/**
 * A navigation that has not committed by now is one that is not coming:
 * a route that threw, or a click the router quietly dropped. Letting the
 * bar sit there for ever would be a lie that outlives the page.
 */
const GIVE_UP_AFTER_MS = 12_000;

/** The run to the right edge once the page has actually landed. */
const FINISH_MS = 240;

type State = "idle" | "pending" | "done";

/**
 * Whether this click is an in-app navigation — one the router will
 * handle, and which can therefore take an unindicated moment.
 *
 * Everything excluded here is excluded because the browser is already
 * saying it: a new tab has its own chrome, an external origin spins the
 * tab's throbber, a download never leaves the page at all.
 */
function isInternalNavigation(event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }

  const anchor = (event.target as Element | null)?.closest?.("a");
  if (!(anchor instanceof HTMLAnchorElement)) return false;
  if (anchor.hasAttribute("download")) return false;
  if (anchor.target && anchor.target !== "_self") return false;

  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#")) return false;

  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;

  // Same page: a hash jump, or the link to where we already are.
  return (
    url.pathname !== window.location.pathname ||
    url.search !== window.location.search
  );
}

function RouteProgressBar() {
  /*
    The raw pathname, not the locale-aware one from `@/i18n/navigation`.
    That one strips the locale segment, so switching English to Nepali on
    the same page would not read as a change and the bar would hang until
    it gave up — and the language switch is one of the slower things a
    visitor can do here.

    `searchParams` is watched too, because filtering the gallery or
    stepping through its pages changes only the query string, and those
    are navigations like any other.
  */
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [state, setState] = useState<State>("idle");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startedAt = useRef<number | null>(null);

  const clear = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  }, []);

  useEffect(() => {
    function start() {
      clear();
      startedAt.current = Date.now();
      timers.current.push(
        setTimeout(() => setState("pending"), APPEAR_AFTER_MS),
        setTimeout(() => {
          startedAt.current = null;
          setState("idle");
        }, GIVE_UP_AFTER_MS),
      );
    }

    function onClick(event: MouseEvent) {
      if (isInternalNavigation(event)) start();
    }

    /*
      Capture, so the bar still starts for a link whose own handler calls
      `preventDefault` and navigates another way, and so it runs before
      whatever closes the drawer the link was sitting in.
    */
    document.addEventListener("click", onClick, true);
    // Back and forward are navigations the reader waits on too.
    window.addEventListener("popstate", start);
    window.addEventListener(ROUTE_PROGRESS_EVENT, start);

    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", start);
      window.removeEventListener(ROUTE_PROGRESS_EVENT, start);
      clear();
    };
  }, [clear]);

  useEffect(() => {
    /*
      The URL changing IS the arrival — the router commits it once the
      page it is going to render is in hand.

      The bar only runs to the edge if it was actually on screen. A
      navigation that finished inside the delay never showed anything,
      and finishing something the reader never saw start is a flash of
      bar for no reason.
    */
    const began = startedAt.current;
    startedAt.current = null;
    clear();

    if (began === null || Date.now() - began < APPEAR_AFTER_MS) {
      setState("idle");
      return;
    }

    setState("done");
    timers.current.push(setTimeout(() => setState("idle"), FINISH_MS));
  }, [pathname, searchParams, clear]);

  if (state === "idle") return null;

  return (
    <div className="route-progress" data-state={state} aria-hidden="true">
      <span />
    </div>
  );
}

/**
 * Mounted once, in the storefront layout.
 *
 * The Suspense boundary is not decoration: `useSearchParams` in a client
 * component opts everything above it out of static rendering, and the
 * storefront's static shells are the whole reason this component exists.
 * The boundary confines that to this one empty div.
 */
export function RouteProgress() {
  return (
    <Suspense fallback={null}>
      <RouteProgressBar />
    </Suspense>
  );
}
