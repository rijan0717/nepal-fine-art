import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { createArtworkAction } from "@/lib/artworks/actions";
import { ArtworkForm } from "@/components/admin/artwork-form";

export const metadata = { title: "Add artwork", robots: { index: false } };

export default async function NewArtworkPage() {
  await requireRole("EDITOR");

  const [categories, places, themes] = await Promise.all([
    prisma.category.findMany({ orderBy: { position: "asc" } }),
    prisma.place.findMany({ orderBy: { nameEn: "asc" } }),
    prisma.theme.findMany({ orderBy: { position: "asc" } }),
  ]);

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Add artwork</h1>
      <p className="text-sm text-ink-muted mb-8">
        Only the English title is required. Everything else can be filled in later.
      </p>

      <ArtworkForm
        action={createArtworkAction}
        submitLabel="Create artwork"
        categories={categories.map((c) => ({ id: c.id, label: c.nameEn }))}
        places={places.map((p) => ({ id: p.id, label: p.nameEn }))}
        themes={themes.map((t) => ({ id: t.id, label: t.nameEn }))}
      />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
