import "server-only";
import type { Model } from "mongoose";
import { Artwork, Category, CommissionWork, Place, Theme } from "@/lib/db";

/**
 * What can be translated, and which fields.
 *
 * One registry rather than a queue hard-coded per model. Everything on this
 * site keeps its translatable copy as paired `<field>En` / `<field>Ne`
 * columns, so the queue, the editor, the suggestion form and the accept
 * action can all be written once against this list instead of four times
 * against four models.
 *
 * It is also the allowlist. A field name arriving from a form is checked
 * against this registry before any write, so no request can name a field
 * that is not translatable content — a `$set` built from an unchecked field
 * name is how a text box becomes a way to edit anything in the document.
 */

export const TRANSLATABLE_KINDS = [
  "artwork",
  "commission",
  "theme",
  "category",
  "place",
] as const;

export type TranslatableKind = (typeof TRANSLATABLE_KINDS)[number];

export type TranslatableField = {
  /** The base name. The English is `<base>En`, the Nepali `<base>Ne`. */
  base: string;
  label: string;
  /** Long prose gets a textarea; a title does not. */
  multiline?: boolean;
  /** Required before the record counts as translated. A missing SEO
   *  description is not a gap in the Nepali page; a missing title is. */
  essential?: boolean;
};

export type KindSpec = {
  kind: TranslatableKind;
  label: string;
  /** Plural, for the queue's headings. */
  labelPlural: string;
  fields: TranslatableField[];
  /** Only artworks carry a translationStatus today. Everything else is
   *  judged complete or not by its fields alone. */
  hasStatus: boolean;
};

export const KINDS: Record<TranslatableKind, KindSpec> = {
  artwork: {
    kind: "artwork",
    label: "Artwork",
    labelPlural: "Artworks",
    hasStatus: true,
    fields: [
      { base: "title", label: "Title", essential: true },
      { base: "story", label: "Story", multiline: true, essential: true },
      { base: "medium", label: "Medium" },
      { base: "seoTitle", label: "SEO title" },
      { base: "seoDesc", label: "SEO description", multiline: true },
    ],
  },
  commission: {
    kind: "commission",
    label: "Commission",
    labelPlural: "Commissions",
    hasStatus: false,
    fields: [
      { base: "title", label: "Title", essential: true },
      { base: "summary", label: "Summary", multiline: true, essential: true },
      { base: "brief", label: "What was asked for", multiline: true },
      { base: "process", label: "How it was made", multiline: true },
      { base: "medium", label: "Medium" },
      { base: "clientCredit", label: "Client credit" },
      { base: "seoTitle", label: "SEO title" },
      { base: "seoDesc", label: "SEO description", multiline: true },
    ],
  },
  theme: {
    kind: "theme",
    label: "Theme",
    labelPlural: "Themes",
    hasStatus: false,
    fields: [
      { base: "name", label: "Name", essential: true },
      { base: "description", label: "Description", multiline: true },
      { base: "seoTitle", label: "SEO title" },
      { base: "seoDesc", label: "SEO description", multiline: true },
    ],
  },
  category: {
    kind: "category",
    label: "Category",
    labelPlural: "Categories",
    hasStatus: false,
    fields: [
      { base: "name", label: "Name", essential: true },
      { base: "description", label: "Description", multiline: true },
      { base: "seoTitle", label: "SEO title" },
      { base: "seoDesc", label: "SEO description", multiline: true },
    ],
  },
  place: {
    kind: "place",
    label: "Place",
    labelPlural: "Places",
    hasStatus: false,
    fields: [
      { base: "name", label: "Name", essential: true },
      { base: "description", label: "Description", multiline: true },
    ],
  },
};

export function isTranslatableKind(value: unknown): value is TranslatableKind {
  return (
    typeof value === "string" &&
    (TRANSLATABLE_KINDS as readonly string[]).includes(value)
  );
}

/** The field spec, or null when the name is not a translatable field of
 *  that kind. Null is a refusal, and every caller treats it as one. */
export function fieldSpec(
  kind: TranslatableKind,
  base: string,
): TranslatableField | null {
  return KINDS[kind].fields.find((f) => f.base === base) ?? null;
}

/**
 * The Mongoose model behind a kind.
 *
 * Typed loosely on purpose. Four models with four different document shapes
 * form a union TypeScript will not call `find` on, and the alternative is a
 * switch at every call site — which is what this registry exists to remove.
 * What keeps it safe is not the document type but the field allowlist above:
 * nothing reaches a `$set` without passing `fieldSpec`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function modelFor(kind: TranslatableKind): Model<any> {
  switch (kind) {
    case "artwork":
      return Artwork;
    case "commission":
      return CommissionWork;
    case "theme":
      return Theme;
    case "category":
      return Category;
    case "place":
      return Place;
  }
}

/** The field used to label a record in a list, whatever the kind calls it. */
export function titleFieldFor(kind: TranslatableKind): string {
  // Artworks and commissions have titles; the taxonomy has names.
  return kind === "artwork" || kind === "commission" ? "title" : "name";
}
