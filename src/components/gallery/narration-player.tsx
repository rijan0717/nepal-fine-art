import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { localeTags } from "@/i18n/routing";

/**
 * The spoken narration for one work.
 *
 * A native `<audio controls>`, with no "use client" and not a line of
 * JavaScript — the same reasoning as `ui/disclosure.tsx`. The browser's own
 * player is keyboard operable, announced correctly by every screen reader,
 * carries the platform's own playback-speed and download affordances, and
 * costs nothing in the bundle. A hand-built transport would have to
 * re-earn all of that and would get it slightly wrong.
 *
 * It does not autoplay: there is no `autoplay` attribute, and there will
 * not be one. Sound starting by itself on a gallery page is hostile, and on
 * a phone it is how a visitor leaves.
 *
 * `preload="none"` because a narration is a few megabytes that most
 * visitors will never play, and a large share of this audience is on
 * metered mobile data. The cost is that the duration only appears once
 * playback starts, which is the right trade here.
 */
export async function NarrationPlayer({
  locale,
  englishUrl,
  nepaliUrl,
}: {
  locale: Locale;
  englishUrl: string | null;
  nepaliUrl: string | null;
}) {
  const t = await getTranslations("gallery");

  const preferred = locale === "ne" ? nepaliUrl : englishUrl;
  const other = locale === "ne" ? englishUrl : nepaliUrl;

  // The reader's own language first. Falling back to the other one is better
  // than hiding the narration entirely, but it has to be labelled: audio
  // gives no warning about what language it is in until it is playing, and
  // the `lang` attribute is what tells assistive technology too.
  const url = preferred ?? other;
  if (!url) return null;

  const isFallback = !preferred;
  const spokenLocale: Locale = isFallback
    ? locale === "ne"
      ? "en"
      : "ne"
    : locale;

  return (
    <div lang={isFallback ? localeTags[spokenLocale] : undefined}>
      <p className="mb-3">{t("narrationIntro")}</p>

      {isFallback && (
        <p className="mb-3 text-ink-faint">
          {t("narrationOtherLanguage", { language: t(`language_${spokenLocale}`) })}
        </p>
      )}

      <audio
        controls
        preload="none"
        src={url}
        className="w-full"
        aria-label={t("narrationLabel")}
      >
        {/* Only reached by a browser with no audio support at all, where a
            plain link is the one thing that still works. */}
        <a href={url} download>
          {t("narrationDownload")}
        </a>
      </audio>
    </div>
  );
}
