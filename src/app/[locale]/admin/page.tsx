import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

export const metadata = { title: "Dashboard", robots: { index: false } };

export default async function AdminDashboard() {
  await requireRole("TRANSLATOR");

  const [total, available, sold, drafts, awaitingTranslation, inquiries] =
    await Promise.all([
      prisma.artwork.count({ where: { deletedAt: null } }),
      prisma.artwork.count({ where: { deletedAt: null, status: "AVAILABLE" } }),
      prisma.artwork.count({ where: { deletedAt: null, status: "SOLD" } }),
      prisma.artwork.count({ where: { deletedAt: null, status: "DRAFT" } }),
      prisma.artwork.count({
        where: { deletedAt: null, OR: [{ titleNe: null }, { storyNe: null }] },
      }),
      prisma.inquiry.count({ where: { status: "NEW" } }),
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
