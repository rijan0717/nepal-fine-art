"use client";

import { Link } from "@/i18n/navigation";
import { setWishlistItem, useWishlist } from "@/lib/wishlist/store";
import { useCart } from "@/lib/cart/store";
import { ProtectedImage } from "@/components/gallery/protected-image";
import { Spinner } from "@/components/ui/skeleton";
import { formatNpr } from "@/lib/content/localise";
import type { Locale } from "@/i18n/routing";
import { useAddFromWishlist } from "./use-add-from-wishlist";

export function WishlistPageClient({
  locale,
  signedIn,
  serverItems,
}: {
  locale: Locale;
  signedIn: boolean;
  serverItems: {
    artworkId: string;
    slug: string;
    titleEn: string;
    titleNe: string | null;
    priceNpr: string | null;
    imageUrl: string | null;
  }[];
}) {
  const localItems = useWishlist();
  const cart = useCart();
  const ne = locale === "ne";
  // The same availability check the drawer runs: a saved price may be
  // months old and the piece may have sold since.
  const { add, checking, blocked } = useAddFromWishlist(ne);

  // Merge account-saved works with any guest/browser-saved works without duplicates.
  const merged = [...serverItems];
  const seen = new Set(serverItems.map((i) => i.artworkId));
  for (const item of localItems) {
    if (!seen.has(item.artworkId)) {
      merged.push(item);
      seen.add(item.artworkId);
    }
  }

  function handleRemove(item: (typeof merged)[number]) {
    setWishlistItem(item, false);
    if (signedIn) {
      fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artworkId: item.artworkId, wanted: false }),
      }).catch(() => {});
    }
  }

  if (merged.length === 0) {
    return (
      <div className="border border-line bg-paper px-6 py-20 text-center">
        <p className="text-ink-muted mb-7">
          {ne
            ? "तपाईंको इच्छासूचीमा अहिलेसम्म कुनै कलाकृति छैन।"
            : "You have not saved any works to your wishlist yet."}
        </p>
        <Link
          href="/artworks"
          className="inline-block rounded-lg bg-[#0a0a0a] px-6 py-3 text-sm font-medium text-white hover:bg-[#262626] transition-colors"
        >
          {ne ? "ग्यालरी हेर्नुहोस्" : "Browse the gallery"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {!signedIn && (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-line bg-paper-sunk px-5 py-3.5 text-sm">
          <p className="text-ink-muted">
            {ne
              ? "यी कलाकृतिहरू यही ब्राउजरमा सुरक्षित छन्। सबै डिभाइसमा राख्न साइन इन गर्नुहोस्।"
              : "Saved in this browser. Sign in to sync your wishlist across devices."}
          </p>
          <Link
            href={{ pathname: "/login", query: { next: "wishlist" } }}
            className="rounded-lg border border-[#0a0a0a] px-4 py-1.5 text-xs font-semibold text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white transition-colors"
          >
            {ne ? "साइन इन" : "Sign in"}
          </Link>
        </div>
      )}

      <div className="grid gap-x-6 gap-y-10 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {merged.map((item) => {
          const title = ne && item.titleNe ? item.titleNe : item.titleEn;
          const price = item.priceNpr ? formatNpr(Number(item.priceNpr), locale) : null;
          const inCart = cart.lines.some((line) => line.artworkId === item.artworkId);
          const isChecking = checking === item.artworkId;
          return (
            <article key={item.artworkId} className="group">
              <div
                data-artwork-figure
                className="relative aspect-[4/5] bg-paper-deep overflow-hidden"
              >
                {item.imageUrl && (
                  <ProtectedImage
                    src={item.imageUrl}
                    alt={title}
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 90vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                )}
                <Link
                  href={{ pathname: "/artworks/[slug]", params: { slug: item.slug } }}
                  aria-hidden="true"
                  tabIndex={-1}
                  className="absolute inset-0 z-10"
                >
                  <span className="sr-only">{title}</span>
                </Link>
              </div>

              <div className="pt-3">
                <Link
                  href={{ pathname: "/artworks/[slug]", params: { slug: item.slug } }}
                  className="block"
                >
                  <h2 className="text-xl text-ink group-hover:text-deep transition-colors">
                    {title}
                  </h2>
                </Link>
                <p className="mt-1 text-sm text-ink-muted tabular-nums">
                  {price ?? (ne ? "मूल्य सोध्नुहोस्" : "Price on request")}
                </p>

                {/* The real call to action, as a button rather than a text
                    link: this page is where someone comes back to buy. A
                    piece with no price cannot go in a cart, so it offers
                    the enquiry route on the artwork page instead. */}
                {item.priceNpr ? (
                  inCart ? (
                    <Link
                      href="/cart"
                      className="mt-3 block w-full rounded-lg border border-ink px-4 py-2.5 text-center text-sm text-ink hover:bg-ink hover:text-paper transition-colors"
                    >
                      {ne ? "कार्टमा छ · कार्ट हेर्नुहोस्" : "In cart · View cart"}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={isChecking}
                      onClick={() => add(item)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm text-paper hover:bg-deep disabled:opacity-60 transition-colors"
                    >
                      {isChecking && <Spinner className="h-3.5 w-3.5 border border-paper/60" />}
                      {isChecking
                        ? ne
                          ? "जाँच हुँदै…"
                          : "Checking…"
                        : ne
                          ? "कार्टमा थप्नुहोस्"
                          : "Add to cart"}
                    </button>
                  )
                ) : (
                  <Link
                    href={{ pathname: "/artworks/[slug]", params: { slug: item.slug } }}
                    className="mt-3 block w-full rounded-lg border border-line px-4 py-2.5 text-center text-sm text-ink hover:border-ink transition-colors"
                  >
                    {ne ? "मूल्य सोध्नुहोस्" : "Ask about this piece"}
                  </Link>
                )}

                {/* Against the card, not in a toast: the answer is about
                    this piece and belongs beside it. */}
                {blocked[item.artworkId] && (
                  <p role="status" className="mt-2 text-xs text-danger">
                    {blocked[item.artworkId]}
                  </p>
                )}

                <div className="mt-2.5 flex items-center gap-4">
                  <Link
                    href={{ pathname: "/artworks/[slug]", params: { slug: item.slug } }}
                    className="text-xs font-medium text-ink underline underline-offset-4"
                  >
                    {ne ? "हेर्नुहोस् →" : "View artwork →"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemove(item)}
                    className="text-xs text-ink-faint hover:text-danger underline underline-offset-4 transition-colors"
                  >
                    {ne ? "हटाउनुहोस्" : "Remove"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
