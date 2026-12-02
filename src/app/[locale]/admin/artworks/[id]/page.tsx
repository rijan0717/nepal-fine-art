import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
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

  const [artwork, categories, places, themes] = await Promise.all([
    prisma.artwork.findUnique({
      where: { id },
      include: { themes: true },
    }),
    prisma.category.findMany({ orderBy: { position: "asc" } }),
    prisma.place.findMany({ orderBy: { nameEn: "asc" } }),
    prisma.theme.findMany({ orderBy: { position: "asc" } }),
  ]);

  if (!artwork) notFound();

  const update = updateArtworkAction.bind(null, artwork.id);
  const remove = deleteArtworkAction.bind(null, artwork.id);

  return (
    <div>
      <div className="flex items-start justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl text-ink mb-1">{artwork.titleEn}</h1>
          <p className="text-sm text-ink-muted">
            {artwork.status} · {artwork.type} · last updated{" "}
            {artwork.updatedAt.toLocaleDateString("en-GB")}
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
        categories={categories.map((c) => ({ id: c.id, label: c.nameEn }))}
        places={places.map((p) => ({ id: p.id, label: p.nameEn }))}
        themes={themes.map((t) => ({ id: t.id, label: t.nameEn }))}
        defaults={{
          titleEn: artwork.titleEn,
          titleNe: artwork.titleNe,
          storyEn: artwork.storyEn,
          storyNe: artwork.storyNe,
          type: artwork.type,
          status: artwork.status,
          physicalLocation: artwork.physicalLocation,
          categoryId: artwork.categoryId,
          placeId: artwork.placeId,
          themeIds: artwork.themes.map((t) => t.themeId),
          mediumEn: artwork.mediumEn,
          mediumNe: artwork.mediumNe,
          widthCm: artwork.widthCm,
          heightCm: artwork.heightCm,
          year: artwork.year,
          priceNpr: artwork.priceNpr?.toString() ?? null,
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
