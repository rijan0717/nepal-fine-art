import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { requireRole } from "@/lib/auth/guards";
import { getArtworkForPreview } from "@/lib/artworks/queries";
import { ArtworkDetail } from "@/components/gallery/artwork-detail";
import { Link } from "@/i18n/navigation";
import { slugFor } from "@/lib/content/localise";

/**
 * An artwork as a visitor would see it, including before it is published.
 *
 * WHY IT LIVES IN THE SITE ROUTE GROUP AND NOT UNDER /admin. The whole
 * value of a preview is that it is the real thing: the storefront header,
 * the storefront footer, the storefront type and spacing, the same
 * component the shop renders. Put it inside the admin and it would be
 * framed by the admin sidebar — the one piece of furniture the buyer
 * never sees — and an editor would be checking their work against a
 * layout that does not exist.
 *
 * WHY IT IS BY ID AND NOT BY SLUG. A draft's slug can be anything, can be
 * blank, and can change on the next save. The id is the one handle the
 * admin already has and the only one that cannot go stale.
 *
 * `requireRole` 404s rather than 403s for everybody else, so the route
 * does not confirm to a stranger that a draft exists at this id.
 */
export const metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

export default async function ArtworkPreviewPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  await requireRole("TRANSLATOR");

  const artwork = await getArtworkForPreview(id);
  if (!artwork) notFound();

  const l = locale as Locale;
  const isPublic = artwork.status !== "DRAFT" && artwork.status !== "ARCHIVED";

  return (
    <>
      {/*
        The bar that says this is not the live page.

        Sticky and loud on purpose. An editor who forgets they are in a
        preview will report a bug against a URL no buyer can open, and —
        worse — may believe a draft is live because it looked live. The
        bar also carries the way back to the record, because the next
        thing anybody does after looking at a preview is change
        something.
      */}
      <div className="sticky top-0 z-30 border-b border-amber-300 bg-amber-100 print:hidden">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5 text-sm">
          <p className="text-amber-950">
            <strong className="font-semibold">Preview</strong>
            <span className="mx-2 text-amber-700" aria-hidden="true">
              ·
            </span>
            {isPublic
              ? "This work is published. Visitors see this page."
              : `Status ${artwork.status.toLowerCase()} — not visible to visitors.`}
          </p>

          <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link
              href={{
                pathname: "/admin/artworks/[id]",
                params: { id: artwork.id },
              }}
              className="font-medium text-amber-950 underline underline-offset-4"
            >
              Back to the record
            </Link>
            {/* Only once there is a published page to open: a link to a
                draft's public address is a link to a 404. */}
            {isPublic && (
              <Link
                href={{
                  pathname: "/artworks/[slug]",
                  params: { slug: slugFor(artwork, l) },
                }}
                className="text-amber-900 underline underline-offset-4"
              >
                Open the live page
              </Link>
            )}
          </span>
        </div>
      </div>

      <ArtworkDetail artwork={artwork} locale={l} preview />
    </>
  );
}

/** Reads the session cookie, so it is rendered per request rather than
 *  prerendered. Required by cacheComponents. */
export const instant = false;
