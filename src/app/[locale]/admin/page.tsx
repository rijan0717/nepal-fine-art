import Link from "next/link";
import { connectDb, Artwork, Inquiry } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { outboxHealth } from "@/lib/email/outbox";
import { describeTransport } from "@/lib/email/transport";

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

  const outbox = await outboxHealth();
  const mail = describeTransport();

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
    {
      label: "Email queued",
      value: outbox.pending,
      href: "/admin",
      hint: "Waiting for the next worker run",
    },
  ];

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Dashboard</h1>
      <p className="text-sm text-ink-muted mb-8">
        An overview of the catalogue and what still needs attention.
      </p>

      {/* Mail is the one subsystem that fails silently: an unconfigured
          transport looks exactly like a working one from inside the app,
          and nobody finds out until a buyer asks where their confirmation
          went. So it is stated here rather than left to be discovered. */}
      {!mail.delivers && (
        <div
          role="status"
          className="border-l-2 border-danger bg-paper p-4 mb-8 text-sm"
        >
          <p className="text-danger">
            No email is being delivered.{" "}
            {mail.name === "log"
              ? "Messages are written to the server log only."
              : `The "${mail.name}" transport is selected but not configured.`}
          </p>
          <p className="text-ink-muted mt-1">
            Order confirmations and password resets are queued and will send
            once a transport is configured — nothing is lost in the meantime.
          </p>
        </div>
      )}

      {outbox.abandoned > 0 && (
        <div
          role="status"
          className="border-l-2 border-danger bg-paper p-4 mb-8 text-sm"
        >
          <p className="text-danger">
            {outbox.abandoned} message
            {outbox.abandoned === 1 ? " has" : "s have"} been abandoned after
            repeated failures.
          </p>
          <p className="text-ink-muted mt-1">
            These will not be retried. Check the server log for the reason.
          </p>
        </div>
      )}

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
