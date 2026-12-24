import type { Locale } from "@/i18n/routing";
import { localise, slugFor } from "@/lib/content/localise";
import { absoluteUrl, SITE_URL } from "@/lib/seo/urls";

/**
 * JSON-LD for an artwork (proposal section 8.1).
 *
 * `VisualArtwork` combined with an `offers` block, because the page is both a
 * catalogue record and a product listing. Google reads the offer for
 * availability and price; the VisualArtwork properties carry the things that
 * matter to an art search — medium, surface, dimensions and the artist as a
 * linked Person entity.
 *
 * Availability is derived from the record rather than from the rendered
 * markup, so a sold piece cannot show "in stock" to a crawler while showing
 * "Sold" to a visitor.
 */

type ArtworkForJsonLd = {
  slugEn: string;
  slugNe: string;
  titleEn: string;
  titleNe: string | null;
  storyEn: string | null;
  storyNe: string | null;
  status: string;
  priceNpr: { toString(): string } | null;
  mediumEn: string | null;
  mediumNe: string | null;
  widthCm: number | null;
  heightCm: number | null;
  year: number | null;
  artist: { nameEn: string; nameNe: string | null; slug: string };
  images: { url: string; altEn: string | null; altNe: string | null }[];
};

export function artworkJsonLd(artwork: ArtworkForJsonLd, locale: Locale) {
  const title = localise(artwork, "title", locale).value;
  const story = localise(artwork, "story", locale).value;
  const artistName = localise(artwork.artist, "name", locale).value;
  const url = absoluteUrl(locale, {
    pathname: "/artworks/[slug]",
    params: { slug: slugFor(artwork, locale) },
  });

  const availability =
    artwork.status === "AVAILABLE"
      ? "https://schema.org/InStock"
      : artwork.status === "SOLD"
        ? "https://schema.org/SoldOut"
        : "https://schema.org/PreOrder";

  return {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    "@id": url,
    url,
    name: title,
    ...(story ? { description: story } : {}),
    inLanguage: locale === "ne" ? "ne-NP" : "en",
    image: artwork.images.map((i) => i.url),
    creator: {
      "@type": "Person",
      name: artistName,
      url: absoluteUrl(locale, "/artist"),
    },
    ...(localise(artwork, "medium", locale).value
      ? { artMedium: localise(artwork, "medium", locale).value }
      : {}),
    ...(artwork.year ? { dateCreated: String(artwork.year) } : {}),
    ...(artwork.widthCm
      ? {
          width: {
            "@type": "QuantitativeValue",
            value: artwork.widthCm,
            unitCode: "CMT",
          },
        }
      : {}),
    ...(artwork.heightCm
      ? {
          height: {
            "@type": "QuantitativeValue",
            value: artwork.heightCm,
            unitCode: "CMT",
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      url,
      availability,
      priceCurrency: "NPR",
      // A null price means "price on request". Omitting `price` entirely is
      // correct here; emitting 0 would advertise the work as free.
      ...(artwork.priceNpr !== null
        ? { price: Number(artwork.priceNpr.toString()) }
        : {}),
      seller: { "@type": "ArtGallery", name: "Nepal Fine Art Gallery" },
    },
  };
}

export function organisationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ArtGallery",
    name: "Nepal Fine Art Gallery",
    url: SITE_URL,
    image: `${SITE_URL}/opengraph-image`,
  };
}

/**
 * JSON-LD as a string safe to put inside a `<script>` element.
 *
 * `JSON.stringify` escapes nothing an HTML parser cares about, so a value
 * containing `</script>` closes the block and everything after it is
 * markup. The copy that reaches these blocks — an artwork's story, a
 * glossary entry, a place description — is free text, and a translation
 * suggestion is something any visitor can submit and a TRANSLATOR can
 * accept with one click. That is a stored-XSS path from an anonymous form
 * to every visitor's page, and the CSP cannot stop it: `script-src` carries
 * `'unsafe-inline'` so that these very blocks can render.
 *
 * Escaping `<`, `>` and `&` as JSON unicode escapes leaves the parsed value
 * identical — a JSON reader resolves `<` back to `<` — while giving
 * the HTML parser nothing to act on. U+2028 and U+2029 are escaped too:
 * they are valid in JSON strings and illegal raw in JavaScript source.
 */
const SCRIPT_UNSAFE: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(
    /[<>&\u2028\u2029]/g,
    (character) => SCRIPT_UNSAFE[character],
  );
}
