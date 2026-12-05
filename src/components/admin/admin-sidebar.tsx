"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/auth/session";

/**
 * The admin sidebar.
 *
 * Ordered by the working day, not by the data model: the dashboard, then
 * the things that arrive from outside and wait on a person (orders,
 * enquiries, customers), then the catalogue, then writing, then settings.
 * Somebody opening this at nine in the morning is going to Orders.
 *
 * NO "ADD" LINKS. "Add artwork" and "Write a post" used to sit here beside
 * "Artworks" and "Blog posts", and again on the dashboard as quick actions
 * — three routes to the same form, and a sidebar you have to read twice to
 * find the list. Creating something now lives on the list page it belongs
 * to, as one "+ New" button, which is also where you land when you were
 * looking for the existing ones.
 *
 * Items are filtered by role, which is a usability decision as much as a
 * security one — the guards already refuse the request. A translator shown
 * an Orders link they cannot open learns only that the tool is broken.
 *
 * A client component purely because it needs `usePathname` to mark the
 * current section. The layout around it stays a server component, so the
 * role check and the queries do not move to the browser.
 */

const RANK: Record<Role, number> = {
  CUSTOMER: 0,
  TRANSLATOR: 1,
  EDITOR: 2,
  ADMIN: 3,
};

type Item = { href: string; label: string; minimum: Role };

const GROUPS: { heading: string; items: Item[] }[] = [
  {
    heading: "Overview",
    items: [{ href: "/admin", label: "Dashboard", minimum: "TRANSLATOR" }],
  },
  {
    heading: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", minimum: "ADMIN" },
      // Same screen as Users, opened on the people who buy. Staff accounts
      // are a settings question; customers are a sales one, and keeping
      // them apart means neither list is mostly the other.
      {
        href: "/admin/users?role=CUSTOMER",
        label: "Customers",
        minimum: "ADMIN",
      },
      { href: "/admin/enquiries", label: "Enquiries", minimum: "EDITOR" },
    ],
  },
  {
    heading: "Catalogue",
    items: [
      { href: "/admin/artworks", label: "Artworks", minimum: "TRANSLATOR" },
      { href: "/admin/commissions", label: "Commissions", minimum: "EDITOR" },
      {
        href: "/admin/certificates",
        // "Certificates" alone could be an SSL certificate or a gift
        // certificate. This is the card that goes in the box with a
        // painting.
        label: "Authenticity certificates",
        minimum: "EDITOR",
      },
    ],
  },
  {
    heading: "Content",
    items: [
      { href: "/admin/posts", label: "Blog", minimum: "EDITOR" },
      { href: "/admin/pages", label: "Pages", minimum: "EDITOR" },
      // Under Content rather than under Orders: a review is something
      // the gallery publishes, and the decision it needs is an editor's.
      { href: "/admin/reviews", label: "Reviews", minimum: "EDITOR" },
      {
        href: "/admin/translations",
        label: "Translations",
        minimum: "TRANSLATOR",
      },
      {
        href: "/admin/suggestions",
        // "Suggestions" said nothing about what was being suggested, or by
        // whom.
        label: "Translation suggestions",
        minimum: "TRANSLATOR",
      },
    ],
  },
  {
    heading: "Settings",
    items: [
      { href: "/admin/users", label: "Users & roles", minimum: "ADMIN" },
      { href: "/admin/settings", label: "System status", minimum: "ADMIN" },
    ],
  },
];

export function AdminSidebar({
  role,
  badges,
}: {
  role: Role;
  /** Counts that deserve attention, keyed by href. Absent or zero shows
   *  nothing — a badge reading "0" is noise pretending to be a signal. */
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();

  // The locale prefix is not part of the admin paths, so compare on the
  // tail. /ne/admin/orders and /admin/orders are the same screen.
  const current = pathname.replace(/^\/(en|ne)(?=\/|$)/, "") || "/";

  return (
    <nav aria-label="Admin" className="lg:sticky lg:top-6">
      <ul className="space-y-6">
        {GROUPS.map((group) => {
          const visible = group.items.filter(
            (item) => RANK[role] >= RANK[item.minimum],
          );
          if (visible.length === 0) return null;

          return (
            <li key={group.heading}>
              <h2 className="text-[11px] uppercase tracking-[0.12em] text-ink-faint mb-2 px-3">
                {group.heading}
              </h2>
              <ul className="space-y-0.5">
                {visible.map((item) => {
                  // A query string is a filtered view of another page, so
                  // it is matched on the whole href; plain paths match
                  // themselves and anything beneath them.
                  const [path, query] = item.href.split("?");
                  const active = query
                    ? false
                    : path === "/admin"
                      ? current === "/admin"
                      : current === path || current.startsWith(`${path}/`);

                  const count = badges?.[item.href] ?? 0;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors ${
                          active
                            ? "bg-ink text-paper"
                            : "text-ink-muted hover:bg-paper-deep hover:text-ink"
                        }`}
                      >
                        <span>{item.label}</span>
                        {count > 0 && (
                          <span
                            className={`text-xs tabular-nums px-1.5 py-0.5 ${
                              active
                                ? "bg-paper/20 text-paper"
                                : "bg-paper-deep text-ink-muted"
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
