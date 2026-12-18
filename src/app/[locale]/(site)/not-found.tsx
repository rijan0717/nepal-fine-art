"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * The page a wrong address lands on.
 *
 * There was none. Every `notFound()` in the storefront fell through to
 * Next's built-in screen — unstyled, English, outside the header and
 * footer, and reached by anyone following an old link or a typo in a
 * WhatsApp message. The copy for this has been in `messages/*.json` since
 * the i18n work; only the route was missing.
 *
 * A CLIENT COMPONENT, which is the one thing `not-found.tsx` constrains.
 * It is rendered without route params, so there is no locale to hand to
 * `getTranslations`. `useTranslations` reads the messages from the
 * provider in the locale layout above it instead, which is correct in both
 * languages and costs nothing: the markup is static, and the only
 * JavaScript is the two links.
 *
 * It does NOT fix the status code, and cannot. An unknown URL answers 200
 * because streaming commits the response the moment a Suspense fallback
 * renders — with `cacheComponents` and a `loading.tsx` on these routes,
 * that is immediately — and `notFound()` firing afterwards cannot take
 * the status back. Next injects `<meta name="robots" content="noindex">`
 * instead, so nothing is indexed. See the note in PROGRESS.md.
 */
export default function NotFound() {
  const t = useTranslations("common");
  // "Home" already exists as a navigation label; a second copy of the
  // same word is a second thing to translate and keep in step.
  const nav = useTranslations("nav");

  return (
    /* `data-not-found` is for the audits, not for styling: an unknown URL
       answers 200, so a tool cannot tell a renamed route from a real page
       by status alone. scripts/audit-a11y.mjs refuses to scan a page
       carrying this, which turns a stale path in its list into a failure
       rather than one more clean result. */
    <div data-not-found className="container-reading py-24 text-center">
      {/* The number is the one thing a visitor recognises before reading
          anything, and it needs no translation. Decorative, so it is not
          announced ahead of the sentence that explains it. */}
      <p
        aria-hidden="true"
        className="font-display text-7xl text-ink-faint mb-6 select-none"
      >
        404
      </p>

      <h1 className="text-4xl text-ink mb-4">{t("notFound")}</h1>

      <p className="text-ink-muted mx-auto mb-10 max-w-md leading-relaxed">
        {t("notFoundBody")}
      </p>

      {/* The gallery first: someone who mistyped an artwork's address is
          looking for a painting, not for the front door. */}
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/artworks"
          className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {t("backToGallery")}
        </Link>
        <Link
          href="/"
          className="text-sm text-ink underline underline-offset-4 transition-colors hover:text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {nav("home")}
        </Link>
      </div>
    </div>
  );
}
