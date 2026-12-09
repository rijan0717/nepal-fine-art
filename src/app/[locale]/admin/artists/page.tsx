import { requireRole } from "@/lib/auth/guards";
import { listArtistsForAdmin } from "@/lib/artist/admin";
import { ArtistRoster } from "@/components/admin/artist-roster";
import { NewArtistForm } from "@/components/admin/new-artist-form";

export const metadata = { title: "Artists", robots: { index: false } };

/**
 * The artists the gallery represents.
 *
 * This screen is a Server Component and stays one: it reads the rows and
 * hands them to the roster, which owns the open-row state and renders each
 * editor itself. It does NOT pass the editor down as a render prop — a
 * function cannot cross the server/client boundary, which is the mistake
 * recorded on the FAQ screen.
 */
export default async function AdminArtistsPage() {
  await requireRole("EDITOR");
  const artists = await listArtistsForAdmin();

  return (
    <div className="max-w-5xl">
      <header className="mb-8">
        <h1 className="font-display text-3xl text-ink">Artists</h1>
        <p className="text-ink-muted mt-1 max-w-2xl">
          Everyone the gallery represents, with their biography, portrait and
          exhibitions. The artist at the top leads: they are the one
          introduced on the home page and the one the press page speaks for.
          Each artwork is attributed to one of them on its own form.
        </p>
      </header>

      <div className="space-y-8">
        <ArtistRoster artists={artists} />
        <NewArtistForm />
      </div>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
