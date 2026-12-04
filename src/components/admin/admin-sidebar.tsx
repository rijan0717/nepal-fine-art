"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/auth/session";

/**
 * The admin sidebar.
 *
 * Grouped by what someone came to do rather than listing every route
 * flat: the catalogue, the shop, the writing, the inbox. A flat list of
 * nine items makes the person read all nine every time.
 *
 * Items are filtered by role, which is a usability decision as much as a
 * security one — the guards already refuse the request. A translator
 * shown an Orders link they cannot open learns only that the tool is
 * broken.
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

type Item = { href: string; label: string; minimum: Role; hint?: string };

const GROUPS: { heading: string; items: Item[] }[] = [
  {
    heading: "Overview",
    items: [{ href: "/admin", label: "Dashboard", minimum: "TRANSLATOR" }],
  },
  {
    heading: "Catalogue",
    items: [
      { href: "/admin/artworks", label: "Artworks", minimum: "TRANSLATOR" },
      {
        href: "/admin/artworks/new",
        label: "Add artwork",
        minimum: "EDITOR",
      },
      {
        href: "/admin/certificates",
        label: "Certificates",
        minimum: "EDITOR",
      },
      {
        href: "/admin/commissions",
        label: "Commissions",
        minimum: "EDITOR",
      },
    ],
  },
  {
    heading: "Shop",
    items: [{ href: "/admin/orders", label: "Orders", minimum: "ADMIN" }],
  },
  {
    heading: "Language",
    items: [
      {
        href: "/admin/translations",
        label: "Translations",
        minimum: "TRANSLATOR",
      },
      {
        href: "/admin/suggestions",
        label: "Suggestions",
        minimum: "TRANSLATOR",
      },
    ],
  },
  {
    heading: "Writing",
    items: [
      { href: "/admin/posts", label: "Blog posts", minimum: "EDITOR" },
      { href: "/admin/posts/new", label: "Write a post", minimum: "EDITOR" },
      { href: "/admin/pages", label: "Pages", minimum: "EDITOR" },
    ],
  },
  {
    heading: "People",
    items: [
      { href: "/admin/enquiries", label: "Enquiries", minimum: "EDITOR" },
      // ADMIN only: names, emails, phone numbers and order history in one
      // table is the most personal screen here.
      { href: "/admin/users", label: "Users", minimum: "ADMIN" },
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
                  // Exact match for index pages, prefix match for the
                  // sections below them — so /admin/orders/123 still
                  // highlights Orders, while /admin never highlights for
                  // everything beneath it.
                  const active =
                    item.href === "/admin"
                      ? current === "/admin"
                      : current === item.href ||
                        (current.startsWith(`${item.href}/`) &&
                          !item.href.endsWith("/new"));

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
