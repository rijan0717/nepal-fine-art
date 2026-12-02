/* eslint-disable @typescript-eslint/no-explicit-any */
import { notFound } from "next/navigation";
import { connectDb, Artwork, Category, Place, Theme } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import {
  updateArtworkAction,
  deleteArtworkAction,
} from "@/lib/artworks/actions";
import { ArtworkForm } from "@/components/admin/artwork-form";

export const metadata = { title: "Edit artwork", robots: { index: false } };

export default async function EditArtworkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("TRANSLATOR");
  const { id } = await params;

  await connectDb();
  const [artwork, categories, places, themes] = await Promise.all([
    Artwork.findById(id).lean() as Promise<any>,
    Category.find().sort({ position: 1 }).lean(),
    Place.find().sort({ nameEn: 1 }).lean(),
    Theme.find().sort({ position: 1 }).lean(),
  ]);

  if (!artwork) notFound();

  const artworkId = String(artwork._id);
  const update = updateArtworkAction.bind(null, artworkId);
  const remove = deleteArtworkAction.bind(null, artworkId);

  return (
    <div>
      <div className="flex items-start justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl text-ink mb-1">{artwork.titleEn}</h1>
          <p className="text-sm text-ink-muted">
            {artwork.status} · {artwork.type} · last updated{" "}
            {new Date(artwork.updatedAt).toLocaleDateString("en-GB")}
          </p>
        </div>

        {user.role === "ADMIN" && (
          <form action={remove}>
            <button
              type="submit"
              className="border border-danger text-danger px-4 py-2 text-sm hover:bg-danger hover:text-paper transition-colors"
            >
              Archive
            </button>
          </form>
        )}
      </div>

      <ArtworkForm
        action={update}
        submitLabel="Save changes"
        categories={categories.map((c) => ({ id: String(c._id), label: c.nameEn }))}
        places={places.map((p) => ({ id: String(p._id), label: p.nameEn }))}
        themes={themes.map((t) => ({ id: String(t._id), label: t.nameEn }))}
        defaults={{
          titleEn: artwork.titleEn,
          titleNe: artwork.titleNe,
          storyEn: artwork.storyEn,
          storyNe: artwork.storyNe,
          type: artwork.type,
          status: artwork.status,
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
          quantity: artwork.quantity,
          seoTitleEn: artwork.seoTitleEn,
          seoTitleNe: artwork.seoTitleNe,
          seoDescEn: artwork.seoDescEn,
          seoDescNe: artwork.seoDescNe,
        }}
      />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
