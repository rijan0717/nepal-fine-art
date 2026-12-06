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

const optionalText = z
  .string()
  .trim()
  .max(10000)
  .optional()
  .transform((v) => (v === "" ? undefined : v));

const optionalShort = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => (v === "" ? undefined : v));

/** Empty string from a form field means "not provided", not zero. */
const optionalNumber = z
  .union([z.string(), z.number()])
  .optional()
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
    quantity: optionalNumber,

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
    if (value.year !== undefined && (value.year < 1900 || value.year > 2100)) {
      ctx.addIssue({
        code: "custom",
        path: ["year"],
        message: "Enter a four-digit year.",
      });
    }
  });

export type ArtworkInput = z.infer<typeof artworkSchema>;

/** Coarse size band for browse-by-size, derived from the longest edge. */
export function deriveSizeBand(
  widthCm?: number,
  heightCm?: number,
): string | undefined {
  const longest = Math.max(widthCm ?? 0, heightCm ?? 0);
  if (!longest) return undefined;
  if (longest < 40) return "SMALL";
  if (longest < 80) return "MEDIUM";
  if (longest < 130) return "LARGE";
  return "STATEMENT";
}
