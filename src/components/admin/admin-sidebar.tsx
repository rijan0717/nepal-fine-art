"use client";

import { useState, useSyncExternalStore } from "react";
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
 * Items are filtered by role, which is a usability decision as much as a
 * security one — the guards already refuse the request.
 *
 * Supports minimize/maximize with persistence in localStorage via
 * `useSyncExternalStore` so SSR and initial hydration stay consistent.
 */

const RANK: Record<Role, number> = {
  CUSTOMER: 0,
  TRANSLATOR: 1,
  EDITOR: 2,
  ADMIN: 3,
};

const STORAGE_KEY = "nfa_admin_sidebar_collapsed";
const listeners = new Set<() => void>();

function readCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function setCollapsedPref(next: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // Ignore storage errors in private browsing.
  }
  for (const listener of listeners) listener();
}

function subscribeCollapsed(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

type IconName =
  | "dashboard"
  | "orders"
  | "customers"
  | "enquiries"
  | "artworks"
  | "taxonomy"
  | "media"
  | "commissions"
  | "certificates"
  | "blog"
  | "pages"
  | "faq"
  | "waitlist"
  | "audit"
  | "reviews"
  | "translations"
  | "suggestions"
  | "users"
  | "settings";

type Item = { href: string; label: string; minimum: Role; icon: IconName };

const GROUPS: { heading: string; items: Item[] }[] = [
  {
    heading: "Overview",
    items: [
      {
        href: "/admin",
        label: "Dashboard",
        minimum: "TRANSLATOR",
        icon: "dashboard",
      },
    ],
  },
  {
    heading: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", minimum: "ADMIN", icon: "orders" },
      {
        href: "/admin/users?role=CUSTOMER",
        label: "Customers",
        minimum: "ADMIN",
        icon: "customers",
      },
      {
        href: "/admin/enquiries",
        label: "Enquiries",
        minimum: "EDITOR",
        icon: "enquiries",
      },
      // Beside Enquiries, because both are people waiting to hear back
      // — and because nothing was reading this list until now.
      {
        href: "/admin/waitlist",
        label: "Waitlist",
        minimum: "EDITOR",
        icon: "waitlist",
      },
    ],
  },
  {
    heading: "Catalogue",
    items: [
      {
        href: "/admin/artworks",
        label: "Artworks",
        minimum: "TRANSLATOR",
        icon: "artworks",
      },
      {
        href: "/admin/catalogue",
        label: "Categories, places & themes",
        minimum: "EDITOR",
        icon: "taxonomy",
      },
      {
        href: "/admin/badges",
        label: "Badges",
        minimum: "EDITOR",
        icon: "taxonomy",
      },
      {
        href: "/admin/artist",
        label: "The artist",
        minimum: "EDITOR",
        icon: "artworks",
      },
      {
        href: "/admin/media",
        label: "Media library",
        minimum: "EDITOR",
        icon: "media",
      },
      {
        href: "/admin/commissions",
        label: "Commissions",
        minimum: "EDITOR",
        icon: "commissions",
      },
      {
        href: "/admin/certificates",
        label: "Authenticity certificates",
        minimum: "EDITOR",
        icon: "certificates",
      },
    ],
  },
  {
    heading: "Content",
    items: [
      { href: "/admin/posts", label: "Blog", minimum: "EDITOR", icon: "blog" },
      { href: "/admin/pages", label: "Pages", minimum: "EDITOR", icon: "pages" },
      // Beside Pages: the FAQ is a page of copy, edited the same way.
      { href: "/admin/faqs", label: "FAQ", minimum: "EDITOR", icon: "faq" },
      {
        href: "/admin/reviews",
        label: "Reviews",
        minimum: "EDITOR",
        icon: "reviews",
      },
      {
        href: "/admin/translations",
        label: "Translations",
        minimum: "TRANSLATOR",
        icon: "translations",
      },
      {
        href: "/admin/suggestions",
        label: "Translation suggestions",
        minimum: "TRANSLATOR",
        icon: "suggestions",
      },
    ],
  },
  {
    heading: "Settings",
    items: [
      {
        href: "/admin/users",
        label: "Users & roles",
        minimum: "ADMIN",
        icon: "users",
      },
      {
        href: "/admin/site",
        label: "Gallery details",
        minimum: "ADMIN",
        icon: "settings",
      },
      {
        href: "/admin/integrations",
        label: "Keys & services",
        minimum: "ADMIN",
        icon: "settings",
      },
      {
        href: "/admin/settings",
        label: "System status",
        minimum: "ADMIN",
        icon: "settings",
      },
      {
        href: "/admin/audit",
        label: "Activity log",
        minimum: "ADMIN",
        icon: "audit",
      },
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
  const collapsed = useSyncExternalStore(
    subscribeCollapsed,
    readCollapsed,
    () => false,
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  // The locale prefix is not part of the admin paths, so compare on the
  // tail. /ne/admin/orders and /admin/orders are the same screen.
  const current = pathname.replace(/^\/(en|ne)(?=\/|$)/, "") || "/";

  return (
    <aside
      aria-label="Admin navigation"
      className={`bg-[#1E2557] text-white shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:h-screen lg:flex lg:flex-col ${
        collapsed ? "lg:w-[4.5rem]" : "lg:w-64"
      }`}
    >
      <div
        className={`flex items-center border-b border-white/15 px-3 py-3.5 ${
          collapsed ? "lg:justify-center" : "justify-between"
        }`}
      >
        <Link
          href="/admin"
          className={`flex items-center gap-2.5 text-sm font-semibold tracking-wide text-white ${
            collapsed ? "lg:hidden" : ""
          }`}
        >
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#E2A23B]" />
          <span>Gallery Admin</span>
        </Link>

        {/* Desktop minimize / maximize toggle */}
        <button
          type="button"
          onClick={() => setCollapsedPref(!collapsed)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Maximize sidebar" : "Minimize sidebar"}
          title={collapsed ? "Maximize sidebar" : "Minimize sidebar"}
          className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
        >
          <ToggleIcon collapsed={collapsed} />
        </button>

        {/* Mobile drawer toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Minimize menu" : "Maximize menu"}
          className="lg:hidden inline-flex items-center gap-1.5 rounded-sm border border-white/20 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10 transition-colors"
        >
          <span>{mobileOpen ? "Minimize" : "Menu"}</span>
          <ToggleIcon collapsed={!mobileOpen} />
        </button>
      </div>

      <nav
        aria-label="Admin"
        className={`${
          mobileOpen ? "block" : "hidden"
        } lg:block flex-1 overflow-y-auto px-2.5 py-4`}
      >
        <ul className="space-y-5">
          {GROUPS.map((group) => {
            const visible = group.items.filter(
              (item) => RANK[role] >= RANK[item.minimum],
            );
            if (visible.length === 0) return null;

            return (
              <li key={group.heading}>
                {!collapsed && (
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55 mb-2 px-2.5">
                    {group.heading}
                  </h2>
                )}
                <ul className="space-y-1">
                  {visible.map((item) => {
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
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? "page" : undefined}
                          title={
                            collapsed
                              ? `${item.label}${count > 0 ? ` (${count})` : ""}`
                              : undefined
                          }
                          className={`relative flex items-center gap-3 rounded-sm px-2.5 py-2 text-sm transition-colors ${
                            collapsed ? "lg:justify-center lg:px-0" : ""
                          } ${
                            active
                              ? "bg-white text-[#1E2557] font-semibold shadow-sm"
                              : "text-white/85 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <SidebarIcon name={item.icon} />

                          <span className={collapsed ? "lg:sr-only" : "truncate"}>
                            {item.label}
                          </span>

                          {count > 0 && !collapsed && (
                            <span
                              className={`ml-auto rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                                active
                                  ? "bg-[#1E2557] text-white"
                                  : "bg-[#E2A23B] text-[#111827]"
                              }`}
                            >
                              {count}
                            </span>
                          )}

                          {count > 0 && collapsed && (
                            <span
                              aria-hidden="true"
                              className="hidden lg:inline-block absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#E2A23B]"
                            />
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
    </aside>
  );
}

function ToggleIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {collapsed ? (
        <path d="m7 4 6 6-6 6" />
      ) : (
        <path d="m13 4-6 6 6 6" />
      )}
    </svg>
  );
}

function SidebarIcon({ name }: { name: IconName }) {
  const props = {
    viewBox: "0 0 24 24",
    className: "h-[18px] w-[18px] shrink-0",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "waitlist":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "audit":
      return (
        <svg {...props}>
          <path d="M5 4h9l5 5v11H5z" />
          <path d="M14 4v5h5" />
          <path d="M8 13h7M8 16.5h5" />
        </svg>
      );
    case "faq":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.5.2-.7.6-.7 1.1v.5" />
          <path d="M12 16.5h.01" />
        </svg>
      );
    case "dashboard":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case "orders":
      return (
        <svg {...props}>
          <path d="M6 7h12l1 13H5L6 7Z" />
          <path d="M9 7a3 3 0 0 1 6 0" />
        </svg>
      );
    case "customers":
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="M16 11a2.5 2.5 0 1 0 0-5" />
          <path d="M17.5 15.5A4.5 4.5 0 0 1 21 20" />
        </svg>
      );
    case "enquiries":
      return (
        <svg {...props}>
          <rect x="3" y="5" width="18" height="14" rx="1.5" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      );
    case "artworks":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="16" rx="1.5" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="m21 16-5-5-6 6-3-3-4 4" />
        </svg>
      );
    case "taxonomy":
      return (
        <svg {...props}>
          <path d="M4 7V4h6l8 8-6 6-8-8V7Z" />
          <circle cx="7.5" cy="7.5" r="1" />
          <path d="m14 4 6 6-5 5" />
        </svg>
      );
    case "media":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 15l3.5-3.5 3 3 2.5-2.5L19 15" />
          <circle cx="8.5" cy="8.5" r="1.3" />
        </svg>
      );
    case "commissions":
      return (
        <svg {...props}>
          <path d="m14 4 6 6-10 10H4v-6L14 4Z" />
          <path d="m11 7 6 6" />
        </svg>
      );
    case "certificates":
      return (
        <svg {...props}>
          <path d="M12 3 4 6.5v5.5c0 5 3.4 8.5 8 9.8 4.6-1.3 8-4.8 8-9.8V6.5L12 3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "blog":
      return (
        <svg {...props}>
          <path d="M6 3h9l4 4v14H6V3Z" />
          <path d="M15 3v4h4" />
          <path d="M9 12h7M9 16h5" />
        </svg>
      );
    case "pages":
      return (
        <svg {...props}>
          <path d="M12 3 3 8l9 5 9-5-9-5Z" />
          <path d="m3 12 9 5 9-5" />
          <path d="m3 16 9 5 9-5" />
        </svg>
      );
    case "reviews":
      return (
        <svg {...props}>
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />
        </svg>
      );
    case "translations":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.5 9h17M3.5 15h17" />
          <path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
        </svg>
      );
    case "suggestions":
      return (
        <svg {...props}>
          <path d="M4 5h16v11H8l-4 4V5Z" />
          <path d="M8 9h8M8 12h5" />
        </svg>
      );
    case "users":
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="m17 11 1.5 1.5L22 9" />
        </svg>
      );
    case "settings":
      return (
        <svg {...props}>
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
          <circle cx="8" cy="7" r="2" fill="#1E2557" />
          <circle cx="16" cy="12" r="2" fill="#1E2557" />
          <circle cx="10" cy="17" r="2" fill="#1E2557" />
        </svg>
      );
  }
}
