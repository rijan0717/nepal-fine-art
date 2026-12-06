import { peekSessionUser } from "@/lib/auth/session";
import { isWishlisted } from "@/lib/account/queries";
import { WishlistButton } from "./wishlist-button";
import type { WishlistItem } from "@/lib/wishlist/store";

export async function WishlistSlot({
  artworkId,
  item,
}: {
  artworkId: string;
  item: WishlistItem;
}) {
  const user = await peekSessionUser();

  return (
    <WishlistButton
      artworkId={artworkId}
      item={item}
      signedIn={Boolean(user)}
      initiallySaved={user ? await isWishlisted(user.id, artworkId) : false}
    />
  );
}

/** Reserves the row so nothing shifts when the real state arrives. */
export function WishlistSlotFallback() {
  return <div className="h-11" aria-hidden="true" />;
}
