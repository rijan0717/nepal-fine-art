import Link from "next/link";
import { connectDb, Artwork, Inquiry } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

export const metadata = { title: "Dashboard", robots: { index: false } };

export default async function AdminDashboard() {
  await requireRole("TRANSLATOR");
  await connectDb();

  const [total, available, sold, drafts, awaitingTranslation, inquiries] =
    await Promise.all([
      Artwork.countDocuments({ deletedAt: null }),
      Artwork.countDocuments({ deletedAt: null, status: "AVAILABLE" }),
      Artwork.countDocuments({ deletedAt: null, status: "SOLD" }),
      Artwork.countDocuments({ deletedAt: null, status: "DRAFT" }),
      Artwork.countDocuments({
        deletedAt: null,
        $or: [{ titleNe: null }, { storyNe: null }],
      }),
      Inquiry.countDocuments({ status: "NEW" }),
    ]);

  const tiles = [
    { label: "Artworks", value: total, href: "/admin/artworks" },
    { label: "Available", value: available, href: "/admin/artworks?status=AVAILABLE" },
    { label: "Sold", value: sold, href: "/admin/artworks?status=SOLD" },
    { label: "Drafts", value: drafts, href: "/admin/artworks?status=DRAFT" },
    {
      label: "Needs Nepali",
      value: awaitingTranslation,
      href: "/admin/artworks?missing=ne",
      hint: "Missing a Nepali title or story",
    },
    { label: "New enquiries", value: inquiries, href: "/admin" },
  ];

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Dashboard</h1>
      <p className="text-sm text-ink-muted mb-8">
        An overview of the catalogue and what still needs attention.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className="block border border-line bg-paper p-5 hover:border-ink-faint transition-colors"
          >
            <div className="text-xs uppercase tracking-wider text-ink-faint">
              {t.label}
            </div>
            <div className="mt-2 text-3xl text-ink tabular-nums">{t.value}</div>
            {t.hint && (
              <div className="mt-1 text-xs text-ink-faint">{t.hint}</div>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
