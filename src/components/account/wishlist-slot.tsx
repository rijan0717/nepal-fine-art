import { peekSessionUser } from "@/lib/auth/session";
import { isWishlisted } from "@/lib/account/queries";
import { WishlistButton } from "./wishlist-button";

/**
 * The save control on an artwork page, with its session read isolated.
 *
 * Artwork pages are prerendered — they are the gallery's main SEO surface
 * and the strategy depends on them being static HTML. Reading a cookie
 * anywhere in that render would opt the whole page out of it. So this is a
 * separate server component, rendered inside a `<Suspense>` boundary, in
 * exactly the way the header's account menu is: the page stays static and
 * only this fragment streams in per request.
 *
 * `peekSessionUser`, never `getCurrentUser`: the latter can rotate the
 * refresh token, and writing a cookie during a render throws.
 */
export async function WishlistSlot({ artworkId }: { artworkId: string }) {
  const user = await peekSessionUser();

  return (
    <WishlistButton
      artworkId={artworkId}
      signedIn={Boolean(user)}
      initiallySaved={user ? await isWishlisted(user.id, artworkId) : false}
    />
  );
}

/** Reserves the row so nothing shifts when the real state arrives. */
export function WishlistSlotFallback() {
  return <div className="h-5" aria-hidden="true" />;
}
