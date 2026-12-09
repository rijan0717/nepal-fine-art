"use client";

import { useRef, useState } from "react";
import { Tap } from "@/components/animations";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  announceWishlistAdd,
  openWishlistDrawer,
  setWishlistItem,
  useWishlist,
  type WishlistItem,
} from "@/lib/wishlist/store";
import { HeartIcon } from "@/components/wishlist/wishlist-heart-button";

/**
 * Product-page Wishlist button with heart icon.
 *
 * Works immediately for both guests (localStorage) and signed-in accounts
 * (synced with MongoDB via `/api/wishlist`). Clicking fills the heart black,
 * triggers the bounce + fly animation to the header wishlist icon, and reveals
 * a direct link to the wishlist page.
 */
export function WishlistButton({
  artworkId,
  item,
  initiallySaved,
  signedIn,
}: {
  artworkId: string;
  item: WishlistItem;
  initiallySaved: boolean;
  signedIn: boolean;
}) {
  const t = useTranslations("account");
  const locale = useLocale();
  const ne = locale === "ne";

  const localList = useWishlist();
  const inLocal = localList.some((w) => w.artworkId === artworkId);
  const [serverSaved, setServerSaved] = useState(initiallySaved);
  const [popping, setPopping] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const saved = signedIn ? serverSaved || inLocal : inLocal;

  function handleToggle() {
    const next = !saved;
    setWishlistItem(item, next);
    if (signedIn) setServerSaved(next);

    if (next) {
      setPopping(true);
      setTimeout(() => setPopping(false), 320);
      announceWishlistAdd(button.current, item.imageUrl);
    }

    fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artworkId, wanted: next }),
    }).catch(() => {});
  }

  return (
    <div className="space-y-2">
      {/* Touch has no hover, so without a press the main wishlist action
          gives no feedback on a phone until the label changes. */}
      <Tap hover={1} tap={0.97} className="block w-full">
        <button
          ref={button}
          type="button"
          aria-pressed={saved}
          onClick={handleToggle}
          className={`w-full rounded-lg border px-6 py-3 text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors ${
            saved
              ? "border-[#0a0a0a] bg-stone-50 text-[#0a0a0a]"
              : "border-line-strong bg-paper text-ink hover:border-[#0a0a0a]"
          }`}
        >
          <HeartIcon filled={saved} popping={popping} />
          <span>
            {saved
              ? t("savedToWishlist")
              : t("saveToWishlist")}
          </span>
        </button>
      </Tap>

      {saved && (
        <div className="flex justify-center">
          <Link
            href="/wishlist"
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }
              event.preventDefault();
              openWishlistDrawer();
            }}
            className="text-xs font-medium text-ink-muted hover:text-ink underline underline-offset-4 transition-colors"
          >
            {ne ? "इच्छासूची हेर्नुहोस् →" : "View wishlist →"}
          </Link>
        </div>
      )}
    </div>
  );
}
