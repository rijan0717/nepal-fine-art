/**
 * Colour families, for browsing the catalogue by colour.
 *
 * Pure: no sharp, no filesystem, nothing server-only, because the filter UI
 * imports the family list and the swatches. The extraction itself lives in
 * `process.ts`, which is already `server-only` — the same split as
 * `constants.ts`.
 *
 * WHY FAMILIES AND NOT DOMINANT COLOURS
 *
 * Asking an image for its dominant colour gives an exact triplet, and a
 * catalogue of paintings answers with a hundred near-identical browns. Nobody
 * browses that. What a visitor means by "show me the blue ones" is a band, so
 * every pixel is sorted into one of a dozen named families and the artwork is
 * tagged with the families that actually cover it.
 *
 * The families are chosen for THIS catalogue — Himalayan landscape, festival,
 * thangka and village work — which is why ochre and brown are separated from
 * red, and why cream exists at all: unprimed canvas and handmade paper are a
 * large share of these pieces and read as a colour, not as "white".
 */

export type ColourFamily =
  | "red"
  | "orange"
  | "gold"
  | "green"
  | "teal"
  | "blue"
  | "violet"
  | "pink"
  | "brown"
  | "cream"
  | "grey"
  | "black";

/**
 * The families in the order they are offered, each with the swatch drawn in
 * the UI. The swatch is a representative of the band, not an average of
 * anything — it only has to make the family recognisable at 24px.
 */
export const COLOUR_FAMILIES: { family: ColourFamily; swatch: string }[] = [
  { family: "red", swatch: "#a32c28" },
  { family: "orange", swatch: "#c86a2a" },
  { family: "gold", swatch: "#c9a227" },
  { family: "green", swatch: "#4a7c4e" },
  { family: "teal", swatch: "#2f7f7b" },
  { family: "blue", swatch: "#2f5d8c" },
  { family: "violet", swatch: "#5b4a8c" },
  { family: "pink", swatch: "#b5527d" },
  { family: "brown", swatch: "#6b4a2f" },
  { family: "cream", swatch: "#e8dcc3" },
  { family: "grey", swatch: "#8a8279" },
  { family: "black", swatch: "#1c1a18" },
];

const FAMILY_KEYS = new Set<string>(COLOUR_FAMILIES.map((c) => c.family));

/** Reads a `?colour=` value. Unrecognised becomes undefined rather than
 *  reaching the query, so a mistyped URL shows the whole gallery. */
export function parseColourFamily(value?: string): ColourFamily | undefined {
  if (!value) return undefined;
  const wanted = value.trim().toLowerCase();
  return FAMILY_KEYS.has(wanted) ? (wanted as ColourFamily) : undefined;
}

/** HSL, with hue in degrees and the rest as fractions. */
export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): { h: number; s: number; l: number } {
  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;
  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h: number;
  if (max === rf) h = ((gf - bf) / d + (gf < bf ? 6 : 0)) * 60;
  else if (max === gf) h = ((bf - rf) / d + 2) * 60;
  else h = ((rf - gf) / d + 4) * 60;

  return { h, s, l };
}

/**
 * The family one pixel belongs to.
 *
 * Order matters. The neutrals are decided first, because a desaturated pixel
 * still has a hue and would otherwise be filed as a very pale blue. Brown is
 * taken out of the orange band before the hue ranges are consulted, since
 * brown IS dark or muted orange and there is no hue that distinguishes them.
 */
export function familyFor(r: number, g: number, b: number): ColourFamily {
  const { h, s, l } = rgbToHsl(r, g, b);

  if (l <= 0.12) return "black";
  if (s < 0.12) return l >= 0.82 ? "cream" : l >= 0.2 ? "grey" : "black";

  // Warm and pale: unprimed canvas, handmade paper, a lit sky.
  //
  // The saturation ceiling is deliberately generous. Raw canvas sits around
  // s=0.45 — well clear of "washed out" — and a tighter bound filed it as
  // orange, which is not a word anyone would use for it. Lightness is doing
  // the real work here; saturation only keeps a pale but vivid yellow out.
  if (h >= 15 && h < 70 && l >= 0.78 && s < 0.55) return "cream";

  // Dark or muted warm: earth, timber, skin, old thangka ground.
  if (h >= 10 && h < 50 && (l < 0.42 || s < 0.42)) return "brown";

  if (h < 15 || h >= 345) return "red";
  if (h < 45) return "orange";
  if (h < 70) return "gold";
  if (h < 160) return "green";
  if (h < 195) return "teal";
  if (h < 255) return "blue";
  if (h < 290) return "violet";
  return "pink";
}

/**
 * The families worth tagging, given a count of pixels per family.
 *
 * A painting is not one colour, so this returns several — but only those with
 * real presence. The 8% floor is what stops a handful of stray pixels putting
 * a landscape into the pink filter, and the cap stops a busy festival scene
 * matching every swatch on the page, which would be the same as matching
 * none. The most-covered family always survives, even below the floor, so
 * every photographed piece is findable by at least one colour.
 */
export const MIN_FAMILY_SHARE = 0.08;
export const MAX_FAMILIES = 4;

export function rankFamilies(
  counts: Map<ColourFamily, number>,
  total: number,
): ColourFamily[] {
  if (total <= 0) return [];

  const ordered = [...counts.entries()]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  if (ordered.length === 0) return [];

  const kept = ordered
    .filter(([, n]) => n / total >= MIN_FAMILY_SHARE)
    .slice(0, MAX_FAMILIES)
    .map(([family]) => family);

  return kept.length > 0 ? kept : [ordered[0][0]];
}
