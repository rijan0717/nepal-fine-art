"use client";

import { useRef, useState } from "react";
import {
  announceWishlistAdd,
  toggleWishlistItem,
  useWishlist,
  type WishlistItem,
} from "@/lib/wishlist/store";

/**
 * Floating heart icon button on artwork cards.
 *
 * Clicking toggles wishlist membership, fills the heart completely black
 * (`fill="#0a0a0a"`), plays a subtle pop animation, and flies a miniature heart
 * preview into the header wishlist icon. Also syncs to the user's account
 * wishlist when signed in.
 */
export function WishlistHeartButton({
  item,
  labelAdd,
  labelSaved,
}: {
  item: WishlistItem;
  labelAdd: string;
  labelSaved: string;
}) {
  const wishlist = useWishlist();
  const saved = wishlist.some((w) => w.artworkId === item.artworkId);
  const [popping, setPopping] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  function handleClick() {
    const next = toggleWishlistItem(item);
    if (next) {
      setPopping(true);
      setTimeout(() => setPopping(false), 320);
      announceWishlistAdd(button.current, item.imageUrl);
    }

    fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artworkId: item.artworkId, wanted: next }),
    }).catch(() => {
      // Guest or offline fallback stays cleanly in localStorage.
    });
  }

  return (
    <button
      ref={button}
      type="button"
      onClick={handleClick}
      aria-label={saved ? labelSaved : labelAdd}
      aria-pressed={saved}
      title={saved ? labelSaved : labelAdd}
      /* z-30, above the sold ribbon and the discount rosette at z-20:
         it is the only control inside the picture, and a decoration
         drawn after it in the markup would otherwise cover its corner
         on the narrowest cards. */
      className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-30 inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-200/90 bg-white/95 text-[#0a0a0a] shadow-sm transition-all hover:border-[#0a0a0a] hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <HeartIcon filled={saved} popping={popping} />
    </button>
  );
}

export function HeartIcon({
  filled,
  popping = false,
  className = "h-[18px] w-[18px]",
}: {
  filled: boolean;
  popping?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} transition-transform duration-300 ${
        popping ? "scale-125" : "scale-100"
      }`}
      fill={filled ? "#0a0a0a" : "none"}
      stroke="#0a0a0a"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.5s-7-4.5-9.2-8.4C1.2 9.2 2.4 5.5 6 4.7c2-.5 4 .3 5.2 1.8L12 7.5l.8-1C14 5 16 4.2 18 4.7c3.6.8 4.8 4.5 3.2 7.4C19 16 12 20.5 12 20.5Z" />
    </svg>
  );
}
