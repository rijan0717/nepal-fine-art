import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { logoutAction } from "@/lib/auth/actions";

/**
 * The admin area is intentionally monolingual (English). It is an internal
 * tool used by a small team, and translating it would double the surface area
 * for no benefit to visitors. The CONTENT edited here is bilingual; the
 * chrome around it is not.
 *
 * Access is checked here in the layout AND again in every server action.
 * A layout guard alone is not sufficient: server actions are reachable
 * directly over HTTP and do not pass through this component.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("TRANSLATOR");

  const nav = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/artworks", label: "Artworks" },
    { href: "/admin/posts", label: "Posts" },
    { href: "/admin/pages", label: "Pages" },
    { href: "/admin/orders", label: "Orders" },
    { href: "/admin/certificates", label: "Certificates" },
    { href: "/admin/enquiries", label: "Enquiries" },
  ];

  return (
    <div lang="en" className="min-h-screen bg-paper-sunk">
      <div className="border-b border-line bg-paper">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <span className="text-sm font-medium text-ink">Gallery admin</span>
            <nav aria-label="Admin">
              <ul className="flex items-center gap-6">
                {nav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm text-ink-muted hover:text-ink transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-ink-faint">
              {user.name} · {user.role}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8">{children}</div>
    </div>
  );
}
