"use client";

import { useSyncExternalStore } from "react";

export type WishlistItem = {
  artworkId: string;
  slug: string;
  titleEn: string;
  titleNe: string | null;
  priceNpr: string | null;
  imageUrl: string | null;
};

const STORAGE_KEY = "nfa_wishlist_v1";
const EMPTY: WishlistItem[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedList: WishlistItem[] = EMPTY;

function readStore(): WishlistItem[] {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    cachedList = Array.isArray(parsed) ? (parsed as WishlistItem[]) : EMPTY;
    return cachedList;
  } catch {
    return EMPTY;
  }
}

function writeStore(items: WishlistItem[]): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(items);
    cachedRaw = serialized;
    cachedList = items;
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore quota/storage errors in private browsing.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWishlist(): WishlistItem[] {
  return useSyncExternalStore(subscribe, readStore, () => EMPTY);
}

export function isSavedLocally(artworkId: string): boolean {
  return readStore().some((item) => item.artworkId === artworkId);
}

export function setWishlistItem(item: WishlistItem, wanted: boolean): void {
  const current = readStore();
  const exists = current.some((x) => x.artworkId === item.artworkId);
  if (wanted && !exists) {
    writeStore([item, ...current]);
  } else if (!wanted && exists) {
    writeStore(current.filter((x) => x.artworkId !== item.artworkId));
  }
}

export function toggleWishlistItem(item: WishlistItem): boolean {
  const current = readStore();
  const exists = current.some((x) => x.artworkId === item.artworkId);
  const next = !exists;
  setWishlistItem(item, next);
  return next;
}

export const WISHLIST_FLY_EVENT = "nfa:wishlist-fly";
export const WISHLIST_OPEN_EVENT = "nfa:wishlist-open";

export function openWishlistDrawer(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(WISHLIST_OPEN_EVENT));
}

export type WishlistFlyDetail = {
  from: { x: number; y: number; width: number; height: number };
  imageUrl: string | null;
};

export function announceWishlistAdd(
  source: HTMLElement | null,
  imageUrl: string | null,
): void {
  if (typeof window === "undefined" || !source) return;
  const rect = source.getBoundingClientRect();
  window.dispatchEvent(
    new CustomEvent<WishlistFlyDetail>(WISHLIST_FLY_EVENT, {
      detail: {
        from: {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          width: rect.width,
          height: rect.height,
        },
        imageUrl,
      },
    }),
  );
}
