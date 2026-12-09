import { connectDb, Category, Place, Theme } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { createArtworkAction } from "@/lib/artworks/actions";
import { ArtworkForm } from "@/components/admin/artwork-form";
import { listBadgeOptions } from "@/lib/admin/badges";
import { listArtistOptions } from "@/lib/artist/admin";

export const metadata = { title: "Add artwork", robots: { index: false } };

export default async function NewArtworkPage() {
  await requireRole("EDITOR");
  const artists = await listArtistOptions();

  await connectDb();
  const [categories, places, themes, badges] = await Promise.all([
    Category.find().sort({ position: 1 }).lean(),
    Place.find().sort({ nameEn: 1 }).lean(),
    Theme.find().sort({ position: 1 }).lean(),
    listBadgeOptions(),
  ]);

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Add artwork</h1>
      <p className="text-sm text-ink-muted mb-8">
        Only the English title is required. Everything else can be filled in later.
      </p>

      <ArtworkForm
        artists={artists}
        action={createArtworkAction}
        submitLabel="Create artwork"
        categories={categories.map((c) => ({ id: String(c._id), label: c.nameEn }))}
        places={places.map((p) => ({ id: String(p._id), label: p.nameEn }))}
        themes={themes.map((t) => ({ id: String(t._id), label: t.nameEn }))}
        badges={badges}
      />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
