"use client";

import { Link, usePathname } from "@/i18n/navigation";

type Item = { href: "/account" | "/account/orders" | "/account/addresses" | "/account/wishlist"; label: string };

/**
 * The account sub-navigation.
 *
 * `usePathname` from `@/i18n/navigation` returns the INTERNAL pathname —
 * `/account/orders` whichever language the visitor is reading — so the
 * current item can be matched against the same href the link is declared
 * with. Comparing against the browser's own path would mean matching
 * `/ne/khata/order` in one language and `/account/orders` in the other.
 */
export function AccountNav({ items }: { items: Item[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="border-b border-line mb-10">
      <ul className="flex flex-wrap gap-x-6">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block py-3 text-sm font-bold border-b-2 -mb-px transition-colors ${
                  active
                    ? "border-ink text-ink"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
