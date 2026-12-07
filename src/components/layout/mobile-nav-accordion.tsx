"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";

export type MobileNavGroup = {
  heading: string;
  links: {
    label: string;
    href: string;
    lang?: string;
  }[];
};

export type MobileNavEntry = {
  key: string;
  label: string;
  href: string;
  groups: MobileNavGroup[];
};

/**
 * Collapsible mobile navigation sections — minimized on load and expanded on tap.
 */
export function MobileNavAccordion({ entries }: { entries: MobileNavEntry[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <ul className="flex flex-col">
      {entries.map((entry) => {
        const hasChildren = entry.groups.length > 0;
        const isOpen = expanded === entry.key;

        if (!hasChildren) {
          return (
            <li key={entry.key} className="border-b border-line">
              <Link
                href={entry.href as "/contact"}
                className="block py-3.5 text-base font-bold text-ink"
              >
                {entry.label}
              </Link>
            </li>
          );
        }

        return (
          <li key={entry.key} className="border-b border-line">
            <button
              type="button"
              onClick={() => setExpanded((cur) => (cur === entry.key ? null : entry.key))}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between py-3.5 text-left text-base font-bold text-ink"
            >
              <span>{entry.label}</span>
              <svg
                viewBox="0 0 24 24"
                className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${
                  isOpen ? "rotate-180" : "rotate-0"
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {isOpen && (
              <div className="space-y-4 pb-4 pl-2 animate-[fade-slide-down_240ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none">
                {entry.groups.map((group) => (
                  <div key={group.heading}>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                      {group.heading}
                    </p>
                    <ul className="space-y-1">
                      {group.links.map((link) => (
                        <li key={`${group.heading}-${link.href}-${link.label}`}>
                          <a
                            href={link.href}
                            lang={link.lang}
                            className="block py-1.5 text-sm font-semibold text-ink-muted hover:text-ink transition-colors"
                          >
                            {link.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
