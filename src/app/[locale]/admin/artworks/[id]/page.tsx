/* eslint-disable @typescript-eslint/no-explicit-any */
import { notFound } from "next/navigation";
import { connectDb, Artwork, Category, Place, Theme } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import {
  updateArtworkAction,
  deleteArtworkAction,
} from "@/lib/artworks/actions";
import { ArtworkForm } from "@/components/admin/artwork-form";
import { listBadgeOptions } from "@/lib/admin/badges";
import { listArtistOptions } from "@/lib/artist/admin";
import { ImageManager } from "@/components/admin/image-manager";
import { NarrationManager } from "@/components/admin/narration-manager";
import { listAdminMediaLibrary } from "@/lib/media/queries";
import { describeStorage } from "@/lib/media/storage";

export const metadata = { title: "Edit artwork", robots: { index: false } };

export default async function EditArtworkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("TRANSLATOR");
  const { id } = await params;

  await connectDb();
  const [artwork, categories, places, themes, mediaLib, badges, artists] = await Promise.all([
    Artwork.findById(id).lean() as Promise<any>,
    Category.find().sort({ position: 1 }).lean(),
    Place.find().sort({ nameEn: 1 }).lean(),
    Theme.find().sort({ position: 1 }).lean(),
    listAdminMediaLibrary(),
    listBadgeOptions(),
    listArtistOptions(),
  ]);

  if (!artwork) notFound();

  const artworkId = String(artwork._id);
  const update = updateArtworkAction.bind(null, artworkId);
  const remove = deleteArtworkAction.bind(null, artworkId);

  return (
    <div>
      {/* The title only. Preview, Archive and Save now sit together in
          the form's own action bar — see `secondaryActions` below. */}
      <div className="mb-6">
        <h1 className="text-3xl text-ink mb-1">{artwork.titleEn}</h1>
        <p className="text-sm text-ink-muted">
          {artwork.status} · {artwork.type} · last updated{" "}
          {new Date(artwork.updatedAt).toLocaleDateString("en-GB")}
        </p>
      </div>

      <ArtworkForm
        artists={artists}
        action={update}
        secondaryActions={
          <>
            <a
              href={`/preview/artworks/${artworkId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-line bg-paper px-4 py-2.5 text-sm text-ink hover:border-ink transition-colors"
            >
              Preview
            </a>

            {/*
              A button with `formAction`, not a nested <form>, which is
              invalid HTML inside the artwork form. `formNoValidate`
              because archiving must not be blocked by a required field
              the editor has not filled in — a record you cannot save is
              exactly the one you may want to archive.
            */}
            {user.role === "ADMIN" && (
              <button
                type="submit"
                formAction={remove}
                formNoValidate
                className="border border-danger text-danger px-4 py-2.5 text-sm hover:bg-danger hover:text-paper transition-colors"
              >
                Archive
              </button>
            )}
          </>
        }
        submitLabel="Save changes"
        categories={categories.map((c) => ({ id: String(c._id), label: c.nameEn }))}
        places={places.map((p) => ({ id: String(p._id), label: p.nameEn }))}
        themes={themes.map((t) => ({ id: String(t._id), label: t.nameEn }))}
        badges={badges}
        defaults={{
          titleEn: artwork.titleEn,
          titleNe: artwork.titleNe,
          summaryEn: artwork.summaryEn,
          summaryNe: artwork.summaryNe,
          storyEn: artwork.storyEn,
          storyNe: artwork.storyNe,
          type: artwork.type,
          status: artwork.status,
          orientation: artwork.orientation ?? "AUTO",
          physicalLocation: artwork.physicalLocation,
          categoryId: artwork.category ? String(artwork.category) : null,
          placeId: artwork.place ? String(artwork.place) : null,
          themeIds: (artwork.themes ?? []).map((t: any) => String(t)),
          mediumEn: artwork.mediumEn,
          mediumNe: artwork.mediumNe,
          widthCm: artwork.widthCm,
          heightCm: artwork.heightCm,
          year: artwork.year,
          priceNpr: artwork.priceNpr != null ? String(artwork.priceNpr) : null,
          compareAtNpr:
            artwork.compareAtNpr != null ? String(artwork.compareAtNpr) : null,
          artistId: artwork.artist ? String(artwork.artist) : null,
          badgeIds: (artwork.badges ?? []).map((b: any) => String(b)),
          featured: Boolean(artwork.featured),
          featuredPosition: artwork.featuredPosition ?? 0,
          quantity: artwork.quantity,
          seoTitleEn: artwork.seoTitleEn,
          seoTitleNe: artwork.seoTitleNe,
          seoDescEn: artwork.seoDescEn,
          seoDescNe: artwork.seoDescNe,
        }}
      />

      {/* Photographs are managed separately from the record. An upload is a
          multi-second job with its own failure modes, and bundling it into
          the main save would mean a failed upload losing an edit. */}
      <div className="mt-10">
        <ImageManager
          artworkId={artworkId}
          storage={describeStorage()}
          libraryItems={mediaLib.items}
          images={(artwork.images ?? []).map((i: any) => ({
            mediaId: String(i.mediaId ?? i._id),
            url: i.url,
            thumbUrl: i.thumbUrl ?? null,
            width: i.width ?? null,
            height: i.height ?? null,
            altEn: i.altEn ?? null,
            altNe: i.altNe ?? null,
            focalX: i.focalX ?? 0.5,
            focalY: i.focalY ?? 0.5,
          }))}
        />
      </div>

      {/* Narration, separate again and for the same reason: a long upload
          must not be able to lose an edit to the record. */}
      <div className="mt-10">
        <NarrationManager
          artworkId={artworkId}
          storage={describeStorage()}
          englishUrl={artwork.audioNarrationEnUrl ?? null}
          nepaliUrl={artwork.audioNarrationNeUrl ?? null}
        />
      </div>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
