import { z } from "zod";
import { slugify } from "../artworks/schema";

const optionalShort = z
  .string()
  .trim()
  .max(200, "Must be 200 characters or fewer")
  .optional()
  .transform((v) => (v === "" ? undefined : v));

const optionalDesc = z
  .string()
  .trim()
  .max(2000, "Must be 2000 characters or fewer")
  .optional()
  .transform((v) => (v === "" ? undefined : v));

const optionalPosition = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => {
    if (v === undefined || v === "" || v === null) return 0;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(9999, Math.trunc(n)));
  });

const optionalImageUrl = z
  .string()
  .trim()
  .max(500, "Image URL is too long")
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine(
    (v) => v === undefined || v.startsWith("/") || /^https?:\/\//i.test(v),
    "Enter a valid image path or URL",
  );

export const categorySchema = z.object({
  nameEn: z
    .string()
    .trim()
    .min(1, "English name is required")
    .max(120, "Must be 120 characters or fewer"),
  nameNe: optionalShort,
  slugEn: optionalShort,
  slugNe: optionalShort,
  descriptionEn: optionalDesc,
  descriptionNe: optionalDesc,
  coverImageUrl: optionalImageUrl,
  position: optionalPosition,
});

export const themeSchema = categorySchema;

export const placeSchema = z.object({
  nameEn: z
    .string()
    .trim()
    .min(1, "English name is required")
    .max(120, "Must be 120 characters or fewer"),
  nameNe: optionalShort,
  slugEn: optionalShort,
  slugNe: optionalShort,
  descriptionEn: optionalDesc,
  descriptionNe: optionalDesc,
  province: optionalShort,
  district: optionalShort,
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type ThemeInput = z.infer<typeof themeSchema>;
export type PlaceInput = z.infer<typeof placeSchema>;

/** Builds a clean base slug from an explicit slug or falls back to the English name. */
export function resolveBaseSlug(
  explicitSlug: string | undefined,
  nameEn: string,
  fallbackPrefix: string,
): string {
  const fromExplicit = explicitSlug ? slugify(explicitSlug) : "";
  if (fromExplicit) return fromExplicit;
  const fromName = slugify(nameEn);
  if (fromName) return fromName;
  return fallbackPrefix;
}
