"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { Collapse } from "@/components/animations";

export type FooterNavLink = {
  href:
    | "/artworks"
    | "/themes"
    | "/commissions"
    | "/places"
    | "/artist"
    | "/about"
    | "/press"
    | "/blog"
    | "/glossary"
    | "/contact"
    | "/faq"
    | "/verify"
    | "/account"
    | "/policies";
  label: string;
};

/**
 * Footer navigation column: collapsible accordion on mobile screens and
 * permanently expanded list on tablet/desktop screens.
 */
export function FooterAccordionColumn({
  heading,
  links,
}: {
  heading: string;
  links: readonly FooterNavLink[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <nav aria-label={heading}>
      {/* Mobile accordion trigger */}
      <div className="sm:hidden border-b border-line">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex w-full items-center justify-between py-3 text-left"
        >
          <span className="text-sm font-bold uppercase tracking-wider text-ink">
            {heading}
          </span>
          <svg
            viewBox="0 0 24 24"
            className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${
              open ? "rotate-180" : "rotate-0"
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

        {/* Collapse rather than `{open && …}`: the CSS keyframe it
            replaces could only play on the way in, so the column snapped
            shut. */}
        <Collapse open={open} className="pb-4 pt-1">
          <ul className="space-y-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="block py-0.5 text-sm font-bold text-ink-muted hover:text-ink transition-colors"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </Collapse>
      </div>

      {/* Tablet/desktop static column */}
      <div className="hidden sm:block">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink mb-3">
          {heading}
        </h2>
        <ul className="space-y-2">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="text-sm font-bold text-ink hover:text-deep transition-colors"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
