import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { requireAccount } from "@/lib/auth/guards";
import { listWishlist } from "@/lib/account/queries";
import { ArtworkCard } from "@/components/gallery/artwork-card";

export const metadata = { title: "Saved work" };

/**
 * The wishlist.
 *
 * Rendered with the same card as the gallery, so a saved piece looks like
 * the piece rather than like a row in a table — and so the sold badge, the
 * price and the image protection all behave identically here.
 */
export default async function AccountWishlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const session = await requireAccount("wishlist");
  const { items, unavailable } = await listWishlist(session.id);

  const l = locale as Locale;
  const t = await getTranslations("account");

  if (items.length === 0) {
    return (
      <div className="border border-line bg-paper px-6 py-20 text-center">
        <p className="text-ink-muted mb-7">{t("wishlistEmpty")}</p>
        <Link
          href="/artworks"
          className="inline-block rounded-lg bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
        >
          {t("wishlistEmptyCta")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <h2 className="text-3xl text-ink mb-6">{t("wishlistTitle")}</h2>

      <div className="grid gap-x-6 gap-y-12 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((artwork, i) => (
          <ArtworkCard
            key={artwork.id}
            artwork={artwork}
            locale={l}
            priority={i === 0}
          />
        ))}
      </div>

      {unavailable > 0 && (
        <p className="mt-10 text-xs text-ink-faint">
          {unavailable === 1
            ? t("wishlistUnavailableOne")
            : t("wishlistUnavailableMany", { count: unavailable })}
        </p>
      )}
    </>
  );
}

export const instant = false;
