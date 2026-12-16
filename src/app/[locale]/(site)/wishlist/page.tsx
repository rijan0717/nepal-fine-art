import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { peekSessionUser } from "@/lib/auth/session";
import { listWishlist } from "@/lib/account/queries";
import { slugFor } from "@/lib/content/localise";
import { WishlistPageClient } from "@/components/wishlist/wishlist-page-client";
import { LoadingShell, SkeletonCardGrid } from "@/components/ui/skeleton";

export const metadata = { title: "Wishlist" };

async function WishlistContent({ locale }: { locale: Locale }) {
  const user = await peekSessionUser();
  const serverItems = user
    ? (await listWishlist(user.id)).items.map((art) => ({
        artworkId: art.id,
        slug: slugFor(art, locale),
        titleEn: art.titleEn,
        titleNe: art.titleNe,
        priceNpr: art.priceNpr !== null ? String(art.priceNpr) : null,
        imageUrl: art.images[0]?.url ?? null,
      }))
    : [];

  return (
    <WishlistPageClient
      locale={locale}
      signedIn={Boolean(user)}
      serverItems={serverItems}
    />
  );
}

export default async function WishlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const ne = l === "ne";

  return (
    <div className="container-page py-12">
      <h1 className="text-4xl text-ink mb-2">
        {ne ? "इच्छासूची" : "Wishlist"}
      </h1>
      <p className="text-sm text-ink-muted mb-8">
        {ne
          ? "तपाईंले मन पराउनुभएका कलाकृतिहरू।"
          : "Artworks you have saved to revisit or collect."}
      </p>

      {/* The saved pieces arrive as a grid of cards, so the placeholder is
          that grid — the lone grey slab this used to show was a different
          shape from what replaced it, which is the one thing a placeholder
          must not be. */}
      <Suspense
        fallback={
          <LoadingShell label="Loading your wishlist…">
            <SkeletonCardGrid count={4} />
          </LoadingShell>
        }
      >
        <WishlistContent locale={l} />
      </Suspense>
    </div>
  );
}

export const instant = false;
