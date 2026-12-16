"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { startRouteProgress } from "@/components/ui/route-progress";
import {
  locales,
  localeNames,
  localeShortNames,
  localeTags,
  type Locale,
} from "@/i18n/routing";

/**
 * Switches language while staying on the equivalent page.
 *
 * `usePathname` from @/i18n/navigation returns the INTERNAL pathname — the
 * canonical "/artworks" rather than the Nepali "/kalakriti" the visitor sees.
 * Passing that to the locale-aware router lets next-intl resolve the correct
 * localised path for the target locale. Using the raw next/navigation
 * pathname here would send a visitor on /ne/kalakriti to /en/kalakriti, which
 * does not exist — the classic bug where switching language drops you on the
 * home page or a 404.
 */
export function SiteLanguageSwitcher() {
  const t = useTranslations("language");
  const current = useLocale() as Locale;
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();

  function switchTo(next: Locale) {
    if (next === current) return;
    /* A whole page in the other language, rarely prefetched, and the
       button that asked for it looks identical until it arrives. */
    startRouteProgress();
    router.replace(
      // @ts-expect-error — params are typed per-route; they are carried
      // through unchanged, which is valid for every route in the app.
      { pathname, params },
      { locale: next },
    );
  }

  return (
    <nav aria-label={t("label")} className="flex items-center">
      <ul className="flex items-center gap-1">
        {locales.map((locale, i) => {
          const isCurrent = locale === current;
          return (
            <li key={locale} className="flex items-center">
              {i > 0 && (
                <span aria-hidden="true" className="text-ink-faint px-1">
                  /
                </span>
              )}
              <button
                type="button"
                lang={localeTags[locale]}
                onClick={() => switchTo(locale)}
                aria-current={isCurrent ? "true" : undefined}
                title={localeNames[locale]}
                aria-label={
                  isCurrent
                    ? t("current", { language: localeNames[locale] })
                    : t("switchTo", { language: localeNames[locale] })
                }
                /*
                  Weight IS the indicator. There used to be a gold rule
                  under the current locale as well, but both buttons
                  were `font-bold`, so the underline was carrying the
                  whole signal on its own and reading as a stray mark
                  next to "EN". Bold against regular says the same thing
                  with nothing extra drawn.

                  `aria-current` above is untouched — the state still
                  has to be announced, and colour and weight are not
                  announced to anybody.
                */
                className={
                  isCurrent
                    ? "text-sm font-bold text-ink"
                    : "text-sm font-normal text-ink-muted hover:text-ink transition-colors"
                }
              >
                {/*
                  The code, with the full name carried by the
                  `aria-label` above and the `title` below — so the
                  header stays short while nothing is lost to anybody
                  reading the page aloud or hovering for a moment.
                */}
                {localeShortNames[locale]}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
