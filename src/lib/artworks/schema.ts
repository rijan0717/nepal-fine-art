import { z } from "zod";

/** Turns a title into a URL-safe slug. Devanagari is transliterated by the
 *  caller; this only normalises Latin input. */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * `.nullish()`, not `.optional()`, on every one of these.
 *
 * `formData.get("x")` returns NULL for a field the form does not contain,
 * not undefined — and `.optional()` accepts undefined only. Any field the
 * form stops rendering therefore fails validation, and because the error
 * lands on a field with nowhere to display it, the save simply does
 * nothing and says nothing.
 *
 * That is not hypothetical. The artwork form has no slug inputs — the
 * slugs are derived from the title — so `slugEn` and `slugNe` arrived as
 * null on every submission and EVERY ARTWORK EDIT FAILED SILENTLY. The
 * editor filled the form, pressed save, and was returned to the same page
 * with no error and no change.
 */
const optionalText = z
  .string()
  .trim()
  .max(10000)
  .nullish()
  .transform((v) => (v == null || v === "" ? undefined : v));

const optionalShort = z
  .string()
  .trim()
  .max(200)
  .nullish()
  .transform((v) => (v == null || v === "" ? undefined : v));

/**
 * The short description.
 *
 * A limit of its own rather than `optionalShort`'s 200, and still a tight
 * one: this line is read in a list of twenty works, where a paragraph is
 * skipped and three sentences are no faster to read than the title alone.
 * The form says as much; the schema is what makes it true.
 */
const optionalSummary = z
  .string()
  .trim()
  .max(300)
  .nullish()
  .transform((v) => (v == null || v === "" ? undefined : v));

/** Empty string from a form field means "not provided", not zero. */
const optionalNumber = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === undefined || v === "" || v === null) return undefined;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : undefined;
  });

export const artworkSchema = z
  .object({
    titleEn: z.string().trim().min(1, "An English title is required").max(200),
    titleNe: optionalShort,
    slugEn: optionalShort,
    slugNe: optionalShort,

    /** One or two lines, shown in the gallery's list view and anywhere the
     *  full story will not fit. Separate from `storyEn` on purpose: the
     *  first sentence of a story is written to open a paragraph, not to
     *  stand alone, and a story cut at a word boundary reads like a fault
     *  in the page rather than a summary. */
    summaryEn: optionalSummary,
    summaryNe: optionalSummary,

    storyEn: optionalText,
    storyNe: optionalText,

    type: z.enum(["ORIGINAL", "PRINT"]),
    status: z.enum(["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "ARCHIVED"]),
    orientation: z
      .enum(["AUTO", "PORTRAIT", "LANDSCAPE", "SQUARE"])
      .default("AUTO"),
    physicalLocation: z.enum([
      "STUDIO",
      "GALLERY",
      "FRAMER",
      "ON_LOAN",
      "SHIPPED",
    ]),

    categoryId: optionalShort,
    placeId: optionalShort,
    themeIds: z.array(z.string()).default([]),

    mediumEn: optionalShort,
    mediumNe: optionalShort,
    widthCm: optionalNumber,
    heightCm: optionalNumber,
    year: optionalNumber,

    /** Undefined means price on request — the piece captures a lead rather
     *  than offering a direct purchase (proposal section 5.6). */
    priceNpr: optionalNumber,
    /** What it used to cost, for the discount badge. See discount.ts —
     *  the percentage itself is never stored. */
    compareAtNpr: optionalNumber,
    /** Who painted it. Required by the schema and, until now, filled in
     *  by whichever artist the database returned first. */
    artistId: z.string().regex(/^[a-f0-9]{24}$/i, "Choose an artist"),
    badgeIds: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).default([]),
    quantity: optionalNumber,

    /** Chosen for the home page. A checkbox arrives as "on" or not at all,
     *  so this is coerced at the edge rather than validated as a boolean. */
    featured: z.boolean().default(false),
    featuredPosition: optionalNumber,

    seoTitleEn: optionalShort,
    seoTitleNe: optionalShort,
    seoDescEn: optionalShort,
    seoDescNe: optionalShort,
  })
  .superRefine((value, ctx) => {
    // Mirrors the database CHECK constraint. Enforced in both places on
    // purpose: the constraint is the guarantee, this is the good error
    // message.
    if (value.type === "ORIGINAL" && value.quantity !== undefined && value.quantity !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "An original is one of a kind, so its quantity must be 1.",
      });
    }
    if (value.priceNpr !== undefined && value.priceNpr < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["priceNpr"],
        message: "Price cannot be negative. Leave it empty for price on request.",
      });
    }
    /**
     * A "was" price that is not above the asking price is not a discount.
     *
     * `discountFor` already refuses to render a badge for it, so this
     * costs the shop nothing — but silently storing a figure that does
     * nothing leaves an editor staring at a form that looks set up and a
     * card with no badge on it, which is a far worse half hour than an
     * error message.
     */
    if (
      value.compareAtNpr !== undefined &&
      value.priceNpr !== undefined &&
      value.compareAtNpr <= value.priceNpr
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtNpr"],
        message:
          "The “was” price must be above the price, or the discount is not a discount.",
      });
    }
    if (value.compareAtNpr !== undefined && value.priceNpr === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtNpr"],
        message:
          "A piece priced on request cannot also be discounted. Set a price, or clear this.",
      });
    }
    if (value.year !== undefined && (value.year < 1900 || value.year > 2100)) {
      ctx.addIssue({
        code: "custom",
        path: ["year"],
        message: "Enter a four-digit year.",
      });
    }
  });

export type ArtworkInput = z.infer<typeof artworkSchema>;

/**
 * The size bands, in the order they are offered, with the longest edge in
 * centimetres. `under` is exclusive, and the last band has no upper bound.
 *
 * Derivation and the filter UI both read this list, so a band cannot come to
 * exist in one and not the other, and the thresholds cannot drift away from
 * the labels a visitor is shown.
 */
export const SIZE_BANDS = [
  { band: "SMALL", slug: "small", under: 40 },
  { band: "MEDIUM", slug: "medium", under: 80 },
  { band: "LARGE", slug: "large", under: 130 },
  { band: "STATEMENT", slug: "statement", under: null },
] as const;

export type SizeBand = (typeof SIZE_BANDS)[number]["band"];

/** Coarse size band for browse-by-size, derived from the longest edge. */
export function deriveSizeBand(
  widthCm?: number,
  heightCm?: number,
): SizeBand | undefined {
  const longest = Math.max(widthCm ?? 0, heightCm ?? 0);
  if (!longest) return undefined;
  return SIZE_BANDS.find((b) => b.under === null || longest < b.under)?.band;
}

/**
 * Reads a `?size=` value from the query string.
 *
 * Case-insensitive, which also means the stored band name works as well as
 * the slug, so a link written by hand before this filter existed keeps
 * resolving. Anything unrecognised comes back undefined rather than reaching
 * the query, so a mistyped query string shows the whole gallery instead of
 * an empty one.
 */
export function parseSizeBand(value?: string): SizeBand | undefined {
  if (!value) return undefined;
  const wanted = value.trim().toLowerCase();
  return SIZE_BANDS.find((b) => b.slug === wanted)?.band;
}
