"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import {
  pushCartToAccount,
  readCartLines,
  syncCartWithAccount,
  useCart,
} from "@/lib/cart/store";

/** Paths whose job is to sign somebody in. */
const AUTH_PATH = /\/(login|register|reset-password|verify)(\/|$)/;

/** Sorted ids, so "the same cart in a different order" is not a change. */
function signature(ids: string[]): string {
  return [...ids].sort().join(",");
}

/**
 * Keeps the browser's cart and the account's cart as one cart.
 *
 * Mounted once in the site layout rather than wired into every button, so
 * there is no "did you remember to sync?" at each call site.
 *
 * THE SIGN-IN CASE IS WHY THIS WATCHES THE PATHNAME. Signing in is a server
 * action that ends in `redirect()`, which App Router performs as a
 * client-side navigation — the layout, and therefore this component, is
 * never remounted. A sync that ran only on mount would miss the one moment
 * it exists for. Leaving an auth route is the signal, and it is a precise
 * one: it fires after a sign-in or a registration and essentially never
 * otherwise.
 *
 * Syncing on every navigation would also work and would cost a request per
 * page view for a visitor who is not signed in at all, which on a gallery
 * people browse at length is a great many requests to learn nothing.
 */
export function CartAccountSync() {
  const pathname = usePathname();
  const locale = useLocale() === "ne" ? "ne" : "en";
  const { lines } = useCart();

  /** What the server last told us it held. */
  const serverSignature = useRef<string | null>(null);
  const wasOnAuthPath = useRef(false);

  // Merge on first load, and again on the way out of an auth page.
  useEffect(() => {
    const onAuthPath = AUTH_PATH.test(pathname);
    const justLeftAuth = wasOnAuthPath.current && !onAuthPath;
    wasOnAuthPath.current = onAuthPath;

    if (serverSignature.current !== null && !justLeftAuth) return;

    let cancelled = false;
    void syncCartWithAccount(locale).then(({ lines: merged }) => {
      if (cancelled) return;
      // Recorded whether or not anybody is signed in: for a guest it stops
      // this effect retrying on every navigation, and the push below is
      // harmless anyway because the endpoint ignores a signed-out caller.
      serverSignature.current = signature(merged.map((l) => l.artworkId));
    });

    return () => {
      cancelled = true;
    };
    // `lines` is deliberately absent: this effect is about the session
    // changing, not the cart changing. The effect below handles that.
  }, [pathname, locale]);

  // Push the visitor's own edits — an add, a removal — up to the account.
  //
  // `lines` is the trigger, but the SIGNATURE IS READ FROM STORAGE, not
  // taken from it. useCart's server snapshot is an empty cart, so for the
  // moment between this component mounting and the store's first read, it
  // reports zero lines for a cart that may hold several. Signing that
  // snapshot and pushing it sends `replace: true` with an empty list and
  // wipes the account cart — which is precisely the loss this whole feature
  // exists to prevent, and it reproduced on the first end-to-end run.
  useEffect(() => {
    if (serverSignature.current === null) return;

    const current = signature(readCartLines().map((l) => l.artworkId));
    if (current === serverSignature.current) return;

    serverSignature.current = current;
    pushCartToAccount(locale);
  }, [lines, locale]);

  return null;
}
