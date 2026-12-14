"use client";

import { useSyncExternalStore } from "react";

/**
 * Guest cart (proposal section 5.2).
 *
 * Held in localStorage, not on the server. A visitor must be able to add work
 * to a cart without an account, and that cart must survive a refresh. Stock is
 * NOT held at this point — adding to a cart reserves nothing. The reservation
 * happens at checkout, under a row lock, because holding a one-of-a-kind
 * painting the moment someone idly clicks would make the gallery unsellable.
 *
 * Written against useSyncExternalStore rather than a state library: the cart
 * is a handful of ids, and a dependency would cost more than it saves.
 */

const KEY = "nfa_cart_v1";

export type CartLine = {
  artworkId: string;
  slug: string;
  titleEn: string;
  titleNe: string | null;
  priceNpr: string | null;
  imageUrl: string | null;
  addedAt: number;
};

type Cart = { lines: CartLine[]; cartId: string };

function newCartId(): string {
  // crypto.randomUUID is unavailable on older Safari and in insecure
  // contexts, so fall back rather than throwing.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `cart_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

const EMPTY: Cart = { lines: [], cartId: "" };

let cache: Cart = EMPTY;
let cacheRaw: string | null = null;
const listeners = new Set<() => void>();

function read(): Cart {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    // Reuse the cached object when the stored string is unchanged.
    // useSyncExternalStore compares by identity and would loop forever if a
    // fresh object were parsed on every call.
    if (raw === cacheRaw) return cache;

    cacheRaw = raw;
    if (!raw) {
      cache = { lines: [], cartId: newCartId() };
      return cache;
    }
    const parsed = JSON.parse(raw) as Partial<Cart>;
    cache = {
      lines: Array.isArray(parsed.lines) ? parsed.lines : [],
      cartId: parsed.cartId || newCartId(),
    };
    return cache;
  } catch {
    // Private browsing, blocked storage or corrupt JSON. An empty cart is a
    // better outcome than a page that will not render.
    cache = { lines: [], cartId: newCartId() };
    return cache;
  }
}

function write(next: Cart): void {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(KEY, raw);
    cacheRaw = raw;
    cache = next;
  } catch {
    // Storage unavailable: keep the cart in memory for this page at least.
    cache = next;
    cacheRaw = null;
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changing the cart should update this one.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cacheRaw = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function addToCart(line: Omit<CartLine, "addedAt">): void {
  const current = read();
  // An original is one of a kind, so a second add is a no-op rather than a
  // quantity increase.
  if (current.lines.some((l) => l.artworkId === line.artworkId)) return;
  write({
    ...current,
    lines: [...current.lines, { ...line, addedAt: Date.now() }],
  });
}

export function removeFromCart(artworkId: string): void {
  const current = read();
  write({
    ...current,
    lines: current.lines.filter((l) => l.artworkId !== artworkId),
  });
}

export function clearCart(): void {
  const current = read();
  write({ ...current, lines: [] });
}

/**
 * One line's price, as a number this shop is willing to add up.
 *
 * THE CART IS IN LOCALSTORAGE, which is to say it is in the hands of
 * whoever is looking at it. A price in there can be edited to "-5000",
 * to "1e9", to "abc" or to null, and `Number()` turns the first two into
 * real numbers and the third into NaN. A NaN anywhere in a subtotal
 * makes the whole total NaN, and the page then offers to sell a painting
 * for "Rs NaN".
 *
 * Nothing here is a security measure and it is not meant to be: the
 * server recomputes every figure from the catalogue before an order is
 * written, which is what actually stops a tampered cart being charged.
 * This is about what the page SHOWS — a nonsense line is worth nothing
 * rather than worth minus something.
 */
export function priceOf(line: Pick<CartLine, "priceNpr">): number {
  const value = Number(line.priceNpr ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + priceOf(line), 0);
}

/**
 * The cart as storage actually holds it, right now.
 *
 * `useCart()` is the right thing to render from, but it is NOT the right
 * thing to make a decision from inside an effect. Its server snapshot is
 * the empty cart, so between hydration and the first `read()` it reports
 * no lines for a cart that has several — and anything that writes based on
 * that answer will write an empty cart over a full one. Ask storage.
 */
export function readCartLines(): CartLine[] {
  if (typeof window === "undefined") return [];
  return read().lines;
}

/**
 * Replace the local cart wholesale.
 *
 * Only for the server's answer to a merge — everything else goes through
 * `addToCart` / `removeFromCart`, which preserve what is already here.
 */
function replaceLines(lines: CartLine[]): void {
  const current = read();
  write({ ...current, lines });
}

/**
 * Push this browser's cart at the account's and adopt the union.
 *
 * Called on load and immediately after a sign-in. For a signed-out visitor
 * the endpoint answers `signedIn: false` and nothing changes, so this is
 * safe to call unconditionally and there is no "am I logged in?" branch to
 * get wrong.
 *
 * The server merges rather than overwrites, so a cart filled on a phone and
 * a cart filled on a laptop end up as one. The result is written back here,
 * which also refreshes prices and titles that may have moved since the line
 * was added, and silently drops anything that has been unpublished.
 *
 * Failure is deliberately quiet. If the network is down or storage is
 * blocked, the visitor keeps the cart they can see; a basket that empties
 * itself because a fetch failed is far worse than one that is briefly out
 * of step with the server.
 */
export async function syncCartWithAccount(
  locale: "en" | "ne" = "en",
): Promise<{ signedIn: boolean; merged: boolean; lines: CartLine[] }> {
  if (typeof window === "undefined") {
    return { signedIn: false, merged: false, lines: [] };
  }

  const before = read().lines;

  try {
    const res = await fetch(`/api/cart?locale=${locale}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        lines: before.map((l) => ({
          artworkId: l.artworkId,
          addedAt: l.addedAt,
        })),
      }),
    });

    if (!res.ok) return { signedIn: false, merged: false, lines: before };

    const data = (await res.json()) as {
      signedIn: boolean;
      lines?: CartLine[];
    };

    if (!data.signedIn || !Array.isArray(data.lines)) {
      return { signedIn: false, merged: false, lines: before };
    }

    const gained = data.lines.length > before.length;
    replaceLines(data.lines);
    return { signedIn: true, merged: gained, lines: data.lines };
  } catch {
    return { signedIn: false, merged: false, lines: before };
  }
}

/**
 * Tell the account about a cart the visitor has just changed.
 *
 * `replace: true` because this follows a removal, and a union would put
 * back the very line they just took out.
 */
export function pushCartToAccount(locale: "en" | "ne" = "en"): void {
  if (typeof window === "undefined") return;

  const lines = read().lines.map((l) => ({
    artworkId: l.artworkId,
    addedAt: l.addedAt,
  }));

  void fetch(`/api/cart?locale=${locale}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ lines, replace: true }),
  }).catch(() => {
    // Same reasoning as the sync above: the visible cart is the one that
    // matters, and a failed write must not disturb it.
  });
}
