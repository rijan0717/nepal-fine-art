"use client";

import { useActionState } from "react";
import type { ArtworkFormState } from "@/lib/artworks/actions";
import { Field, FormError, inputClass, labelClass } from "@/components/ui/field";

type Option = { id: string; label: string };

type Props = {
  action: (
    state: ArtworkFormState,
    formData: FormData,
  ) => Promise<ArtworkFormState>;
  categories: Option[];
  places: Option[];
  themes: Option[];
  defaults?: Partial<{
    titleEn: string;
    titleNe: string | null;
    slugEn: string;
    slugNe: string;
    storyEn: string | null;
    storyNe: string | null;
    type: string;
    status: string;
    physicalLocation: string;
    categoryId: string | null;
    placeId: string | null;
    themeIds: string[];
    mediumEn: string | null;
    mediumNe: string | null;
    widthCm: number | null;
    heightCm: number | null;
    year: number | null;
    priceNpr: string | null;
    quantity: number;
    seoTitleEn: string | null;
    seoTitleNe: string | null;
    seoDescEn: string | null;
    seoDescNe: string | null;
  }>;
  submitLabel: string;
};

export function ArtworkForm({
  action,
  categories,
  places,
  themes,
  defaults = {},
  submitLabel,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="space-y-10">
      <FormError message={state.error} />

      {/* ------------------------------------------------------------------ */}
      <section className="border border-line bg-paper p-6">
        <h2 className="text-lg text-ink mb-1">Title and story</h2>
        <p className="text-xs text-ink-faint mb-5">
          English is required and is the fallback shown when Nepali is missing.
        </p>

        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Title (English)" htmlFor="titleEn" errors={err("titleEn")}>
            <input
              id="titleEn"
              name="titleEn"
              required
              defaultValue={defaults.titleEn ?? ""}
              className={inputClass}
            />
          </Field>

          <Field
            label="Title (Nepali)"
            htmlFor="titleNe"
            errors={err("titleNe")}
            hint="Leave empty to fall back to English."
          >
            <input
              id="titleNe"
              name="titleNe"
              lang="ne"
              defaultValue={defaults.titleNe ?? ""}
              className={inputClass}
            />
          </Field>

          <Field label="Story (English)" htmlFor="storyEn" errors={err("storyEn")}>
            <textarea
              id="storyEn"
              name="storyEn"
              rows={5}
              defaultValue={defaults.storyEn ?? ""}
              className={inputClass}
            />
          </Field>

          <Field
            label="Story (Nepali)"
            htmlFor="storyNe"
            errors={err("storyNe")}
            hint="Reviewed by a Nepali speaker before publishing."
          >
            <textarea
              id="storyNe"
              name="storyNe"
              lang="ne"
              rows={5}
              defaultValue={defaults.storyNe ?? ""}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      <section className="border border-line bg-paper p-6">
        <h2 className="text-lg text-ink mb-5">Classification</h2>

        <div className="grid gap-5 md:grid-cols-3">
          <Field label="Category" htmlFor="categoryId">
            <select
              id="categoryId"
              name="categoryId"
              defaultValue={defaults.categoryId ?? ""}
              className={inputClass}
            >
              <option value="">None</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Place" htmlFor="placeId">
            <select
              id="placeId"
              name="placeId"
              defaultValue={defaults.placeId ?? ""}
              className={inputClass}
            >
              <option value="">None</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Medium (English)" htmlFor="mediumEn">
            <input
              id="mediumEn"
              name="mediumEn"
              defaultValue={defaults.mediumEn ?? ""}
              placeholder="Acrylic on canvas"
              className={inputClass}
            />
          </Field>

          <Field label="Medium (Nepali)" htmlFor="mediumNe">
            <input
              id="mediumNe"
              name="mediumNe"
              lang="ne"
              defaultValue={defaults.mediumNe ?? ""}
              className={inputClass}
            />
          </Field>
        </div>

        <fieldset className="mt-6">
          <legend className={labelClass}>Themes</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {themes.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="themeIds"
                  value={t.id}
                  defaultChecked={defaults.themeIds?.includes(t.id)}
                />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {/* ------------------------------------------------------------------ */}
      <section className="border border-line bg-paper p-6">
        <h2 className="text-lg text-ink mb-1">Availability and price</h2>
        <p className="text-xs text-ink-faint mb-5">
          An original is always one of a kind. Leave the price empty to show
          &ldquo;price on request&rdquo; and capture an enquiry instead.
        </p>

        <div className="grid gap-5 md:grid-cols-3">
          <Field label="Type" htmlFor="type">
            <select
              id="type"
              name="type"
              defaultValue={defaults.type ?? "ORIGINAL"}
              className={inputClass}
            >
              <option value="ORIGINAL">Original</option>
              <option value="PRINT">Print</option>
            </select>
          </Field>

          <Field label="Status" htmlFor="status">
            <select
              id="status"
              name="status"
              defaultValue={defaults.status ?? "DRAFT"}
              className={inputClass}
            >
              <option value="DRAFT">Draft</option>
              <option value="AVAILABLE">Available</option>
              <option value="RESERVED">Reserved</option>
              <option value="SOLD">Sold</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </Field>

          <Field
            label="Physical location"
            htmlFor="physicalLocation"
            hint="A piece on loan cannot be added to a cart."
          >
            <select
              id="physicalLocation"
              name="physicalLocation"
              defaultValue={defaults.physicalLocation ?? "STUDIO"}
              className={inputClass}
            >
              <option value="STUDIO">Studio</option>
              <option value="GALLERY">Gallery</option>
              <option value="FRAMER">At the framer</option>
              <option value="ON_LOAN">On loan to an exhibition</option>
              <option value="SHIPPED">Shipped</option>
            </select>
          </Field>

          <Field label="Price (NPR)" htmlFor="priceNpr" errors={err("priceNpr")}>
            <input
              id="priceNpr"
              name="priceNpr"
              type="number"
              min="0"
              step="1"
              defaultValue={defaults.priceNpr ?? ""}
              className={inputClass}
            />
          </Field>

          <Field
            label="Quantity"
            htmlFor="quantity"
            errors={err("quantity")}
            hint="Ignored for originals, which are always 1."
          >
            <input
              id="quantity"
              name="quantity"
              type="number"
              min="0"
              defaultValue={defaults.quantity ?? 1}
              className={inputClass}
            />
          </Field>

          <Field label="Year" htmlFor="year" errors={err("year")}>
            <input
              id="year"
              name="year"
              type="number"
              defaultValue={defaults.year ?? ""}
              className={inputClass}
            />
          </Field>

          <Field label="Width (cm)" htmlFor="widthCm">
            <input
              id="widthCm"
              name="widthCm"
              type="number"
              step="0.1"
              min="0"
              defaultValue={defaults.widthCm ?? ""}
              className={inputClass}
            />
          </Field>

          <Field label="Height (cm)" htmlFor="heightCm">
            <input
              id="heightCm"
              name="heightCm"
              type="number"
              step="0.1"
              min="0"
              defaultValue={defaults.heightCm ?? ""}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      <section className="border border-line bg-paper p-6">
        <h2 className="text-lg text-ink mb-1">Search engine listing</h2>
        <p className="text-xs text-ink-faint mb-5">
          Each language is indexed separately, so both sets matter.
        </p>

        <div className="grid gap-5 md:grid-cols-2">
          <Field label="SEO title (English)" htmlFor="seoTitleEn">
            <input
              id="seoTitleEn"
              name="seoTitleEn"
              defaultValue={defaults.seoTitleEn ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="SEO title (Nepali)" htmlFor="seoTitleNe">
            <input
              id="seoTitleNe"
              name="seoTitleNe"
              lang="ne"
              defaultValue={defaults.seoTitleNe ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Meta description (English)" htmlFor="seoDescEn">
            <textarea
              id="seoDescEn"
              name="seoDescEn"
              rows={2}
              defaultValue={defaults.seoDescEn ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Meta description (Nepali)" htmlFor="seoDescNe">
            <textarea
              id="seoDescNe"
              name="seoDescNe"
              lang="ne"
              rows={2}
              defaultValue={defaults.seoDescNe ?? ""}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
