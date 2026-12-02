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

export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + Number(l.priceNpr ?? 0), 0);
}
