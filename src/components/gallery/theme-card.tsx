import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { localise, slugFor } from "@/lib/content/localise";

export type ThemeCardData = {
  id: string;
  slugEn: string;
  slugNe: string;
  nameEn: string;
  nameNe: string | null;
  descriptionEn: string | null;
  descriptionNe: string | null;
  /** A work from this theme, used as the cover. */
  cover: {
    url: string;
    blurDataUrl: string | null;
    focalX: number;
    focalY: number;
  } | null;
};

/**
 * A theme, as a picture rather than a box of text.
 *
 * These were bordered paragraphs, which on a site whose whole argument is
 * "look at the paintings" asked people to read their way into the work.
 * Each card now leads with a piece from inside the theme.
 *
 * The cover is a real artwork rather than separate artwork chosen for the
 * theme: one fewer thing for the gallery to maintain, and it is always
 * current. If the theme has no photographed work the card falls back to a
 * tone, so a part-photographed catalogue still looks deliberate.
 *
 * The whole card is one link. The image and the arrow respond to hover on
 * the group, and the focus ring is on the link itself, so a keyboard user
 * sees exactly the same affordance a mouse user does.
 *
 * It renders the link, NOT the surrounding `<li>`. The list item belongs to
 * whatever is building the list, which is the only thing that knows whether
 * the item needs to be an animated element — and nothing may come between a
 * `<ul>` and its `<li>` without the browser's parser moving it.
 */
export function ThemeCard({
  theme,
  locale,
}: {
  theme: ThemeCardData;
  locale: Locale;
}) {
  const name = localise(theme, "name", locale);
  const description = localise(theme, "description", locale);

  return (
    <Link
      href={{ pathname: "/artworks", query: { theme: slugFor(theme, locale) } }}
      className="group block h-full border border-line bg-paper overflow-hidden transition-[transform,border-color,box-shadow] duration-300 hover:border-ink-faint hover:shadow-[0_18px_40px_rgba(28,25,23,0.09)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
    >
      <div className="relative aspect-[16/10] bg-paper-deep overflow-hidden">
        {theme.cover ? (
          <Image
            src={theme.cover.url}
            // Decorative: the theme's name follows immediately below, so
            // describing the cover again would be read twice.
            alt=""
            fill
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 90vw"
            placeholder={theme.cover.blurDataUrl ? "blur" : "empty"}
            blurDataURL={theme.cover.blurDataUrl ?? undefined}
            loading="lazy"
            style={{
              objectPosition: `${(theme.cover.focalX * 100).toFixed(1)}% ${(theme.cover.focalY * 100).toFixed(1)}%`,
            }}
            className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 bg-paper-deep" />
        )}
      </div>

      <div className="p-5">
        <span className="flex items-baseline justify-between gap-3">
          <span lang={name.lang} className="text-xl text-ink">
            {name.value}
          </span>
          <span
            aria-hidden="true"
            className="text-ink-faint transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
          >
            →
          </span>
        </span>

        {description.value && (
          <span
            lang={description.lang}
            className="mt-1.5 block text-sm text-ink-muted"
          >
            {description.value}
          </span>
        )}
      </div>
    </Link>
  );
}
