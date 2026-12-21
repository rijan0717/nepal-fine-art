"use client";

import { useState } from "react";
import { addToCart } from "@/lib/cart/store";
import { validateCartAction, type CartLineState } from "@/lib/cart/actions";
import type { WishlistItem } from "@/lib/wishlist/store";

/**
 * Adding a saved piece to the cart — after checking it is still for sale.
 *
 * A wishlist is the one list on this site that is expected to be old:
 * people save a piece and come back to it months later, and what they
 * saved is a title, a price and a photograph copied into storage at the
 * moment they pressed the heart. Nothing in it knows the piece has since
 * sold. Adding it straight to the cart let a buyer carry something that
 * is gone all the way to checkout before anything said so — and the
 * price travelling with it could be a figure the gallery no longer
 * charges.
 *
 * `validateCartAction` is the same check the cart page runs on load, so
 * there is one definition of "available" rather than a second one here,
 * and the fresh price it returns is the one that goes into the cart.
 *
 * Shared by the wishlist drawer and the wishlist page, so the two cannot
 * drift into checking differently — or one of them not checking.
 */
export function useAddFromWishlist(ne: boolean) {
  /** The piece whose availability is being checked, so its button can say so. */
  const [checking, setChecking] = useState<string | null>(null);
  /** Why a piece could not be added, kept against the row it belongs to. */
  const [blocked, setBlocked] = useState<Record<string, string>>({});

  async function add(item: WishlistItem) {
    // The button is disabled while this runs, but only from the next
    // render — and this is a round trip, so there is time for a second
    // click. Two checks for one piece is two queries and a race over
    // which answer lands last.
    if (checking) return;

    setChecking(item.artworkId);
    setBlocked((current) => {
      const next = { ...current };
      delete next[item.artworkId];
      return next;
    });

    try {
      const [state] = await validateCartAction([item.artworkId]);

      // No record at all means the piece has been withdrawn from the
      // catalogue entirely, which is as good a reason as any of the named
      // ones and must not fall through to "add it anyway".
      if (!state || !state.available) {
        setBlocked((current) => ({
          ...current,
          [item.artworkId]: reasonText(state?.reason, ne),
        }));
        return;
      }

      addToCart({
        artworkId: item.artworkId,
        slug: item.slug,
        titleEn: item.titleEn,
        titleNe: item.titleNe,
        // The catalogue's figure, not the one saved with the heart.
        priceNpr: state.priceNpr ?? item.priceNpr,
        imageUrl: item.imageUrl,
      });
    } catch {
      setBlocked((current) => ({
        ...current,
        [item.artworkId]: ne
          ? "अहिले जाँच गर्न सकिएन। फेरि प्रयास गर्नुहोस्।"
          : "That could not be checked just now. Please try again.",
      }));
    } finally {
      setChecking(null);
    }
  }

  return { add, checking, blocked };
}

function reasonText(reason: CartLineState["reason"], ne: boolean): string {
  switch (reason) {
    case "SOLD":
      return ne ? "यो कलाकृति बिक्री भइसक्यो।" : "This piece has sold.";
    case "RESERVED":
      return ne
        ? "अर्को ग्राहकले राखेका छन्।"
        : "Another buyer is holding this piece.";
    case "ON_LOAN":
      return ne ? "प्रदर्शनीमा पठाइएको छ।" : "On loan to an exhibition.";
    case "PRICE_ON_REQUEST":
      return ne
        ? "मूल्यका लागि ग्यालरीमा सोध्नुहोस्।"
        : "Ask the gallery for a price on this piece.";
    default:
      return ne ? "अब उपलब्ध छैन।" : "No longer available.";
  }
}
