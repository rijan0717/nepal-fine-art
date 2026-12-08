import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listBadgesForAdmin } from "@/lib/admin/badges";
import { BadgeManager } from "@/components/admin/badge-manager";

export const metadata = { title: "Badges", robots: { index: false } };

/**
 * Editorial badges.
 *
 * Its own screen rather than a fourth tab on the catalogue taxonomy page:
 * categories, themes and places are the structure a visitor browses by,
 * each with its own URL and its own SEO. A badge is a label on a card and
 * has neither. Putting them together would suggest badges are another way
 * in, and the first thing anybody would ask for is a page listing them.
 */
export default async function AdminBadgesPage() {
  await requireRole("EDITOR");
  const badges = await listBadgesForAdmin();

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl text-ink">Badges</h1>
          <p className="text-ink-muted mt-1">
            Short editorial labels for artwork cards — a best seller, an
            antique piece. Choose them on the artwork form.
          </p>
        </div>
        <Link
          href="/admin/artworks"
          className="border border-line-strong bg-paper px-3.5 py-2 text-xs text-ink-muted hover:border-ink hover:text-ink transition-colors"
        >
          ← Back to artworks
        </Link>
      </div>

      <BadgeManager badges={badges} />
    </div>
  );
}

/**
 * Rendered per request, like every other admin screen.
 *
 * It reads the session to check the role and the database for the badge
 * list, neither of which can be prerendered — without this the build
 * fails on "uncached or runtime data during prerendering".
 */
export const instant = false;
