import { requireRole } from "@/lib/auth/guards";
import { listAdminMediaLibrary } from "@/lib/media/queries";
import { describeStorage } from "@/lib/media/storage";
import { MediaLibrary } from "@/components/admin/media-library";

export const metadata = { title: "Media library", robots: { index: false } };

/**
 * WordPress-style admin Media Library.
 *
 * Shows all uploaded media and existing artwork images in one grid so editors
 * can upload compressed WebP images, interactively crop (Portrait / Landscape /
 * Square / Free), and attach images directly to any artwork.
 */
export default async function AdminMediaPage() {
  await requireRole("EDITOR");

  const { items, artworks } = await listAdminMediaLibrary();
  const storage = describeStorage();

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl text-ink mb-1">Media library</h1>
        <p className="text-sm text-ink-muted">
          Upload, compress, crop, and assign artwork images across the catalogue.
        </p>
      </div>

      <MediaLibrary items={items} artworks={artworks} storage={storage} />
    </div>
  );
}

export const instant = false;
