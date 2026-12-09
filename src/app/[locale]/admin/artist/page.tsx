import { requireRole } from "@/lib/auth/guards";
import { getArtistForAdmin } from "@/lib/artist/admin";
import { ArtistEditor } from "@/components/admin/artist-editor";

export const metadata = { title: "The artist", robots: { index: false } };

/**
 * The artist record.
 *
 * One screen, not a list: this is a single-artist gallery, and the whole
 * site is built on that — `getArtist()` takes no argument and the header
 * carries one name. A roster screen with one permanent row would imply a
 * second artist can be added, which nothing else here supports.
 */
export default async function AdminArtistPage() {
  await requireRole("EDITOR");
  const artist = await getArtistForAdmin();

  return (
    <div className="max-w-6xl">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">The artist</h1>
        <p className="text-ink-muted mt-1 max-w-2xl">
          The biography, portrait and exhibition history behind the artist
          page, the press page and the introduction on the home page.
        </p>
      </div>

      <ArtistEditor artist={artist} />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
