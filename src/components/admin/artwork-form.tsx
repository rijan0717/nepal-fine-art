"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import type { ArtworkFormState } from "@/lib/artworks/actions";
import {
  quickCreateTaxonomyAction,
  type TaxonomyKind,
} from "@/lib/admin/taxonomy-actions";
import { PROVINCES } from "@/lib/shipping/nepal";
import { Field, FormError, inputClass, labelClass } from "@/components/ui/field";
import { BadgePill } from "@/components/gallery/badge-pill";
import { DiscountBadge } from "@/components/gallery/discount-badge";
import { discountFor } from "@/lib/pricing/discount";
import type { BadgeTone } from "@/lib/badges/tones";

type Option = { id: string; label: string };

type Props = {
  action: (
    state: ArtworkFormState,
    formData: FormData,
  ) => Promise<ArtworkFormState>;
  artists: { id: string; nameEn: string }[];
  categories: Option[];
  places: Option[];
  themes: Option[];
  badges: { id: string; nameEn: string; tone: BadgeTone }[];
  defaults?: Partial<{
    titleEn: string;
    titleNe: string | null;
    slugEn: string;
    slugNe: string;
    storyEn: string | null;
    storyNe: string | null;
    type: string;
    status: string;
    orientation: string;
    physicalLocation: string;
    artistId: string | null;
    categoryId: string | null;
    placeId: string | null;
    themeIds: string[];
    mediumEn: string | null;
    mediumNe: string | null;
    widthCm: number | null;
    heightCm: number | null;
    year: number | null;
    priceNpr: string | null;
    compareAtNpr: string | null;
    badgeIds: string[];
    quantity: number;
    featured: boolean;
    featuredPosition: number;
    seoTitleEn: string | null;
    seoTitleNe: string | null;
    seoDescEn: string | null;
    seoDescNe: string | null;
  }>;
  submitLabel: string;
};

export function ArtworkForm({
  action,
  artists,
  categories,
  places,
  themes,
  badges,
  defaults = {},
  submitLabel,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [categoryOptions, setCategoryOptions] = useState(categories);
  const [placeOptions, setPlaceOptions] = useState(places);
  const [themeOptions, setThemeOptions] = useState(themes);

  // Falls back to the first artist on the roster, which for a single-artist
  // gallery means the field is already right and nobody has to touch it.
  const [selectedArtistId, setSelectedArtistId] = useState(
    defaults.artistId ?? artists[0]?.id ?? "",
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    defaults.categoryId ?? "",
  );
  const [selectedPlaceId, setSelectedPlaceId] = useState(defaults.placeId ?? "");
  const [selectedThemeIds, setSelectedThemeIds] = useState<string[]>(
    defaults.themeIds ?? [],
  );

  const [selectedBadgeIds, setSelectedBadgeIds] = useState<string[]>(
    defaults.badgeIds ?? [],
  );

  // Controlled, so the discount preview can be worked out as they type.
  const [priceNpr, setPriceNpr] = useState(defaults.priceNpr ?? "");
  const [compareAtNpr, setCompareAtNpr] = useState(
    defaults.compareAtNpr ?? "",
  );
  const discount = discountFor(
    priceNpr.trim() === "" ? null : Number(priceNpr),
    compareAtNpr.trim() === "" ? null : Number(compareAtNpr),
  );

  const [quickOpen, setQuickOpen] = useState<TaxonomyKind | null>(null);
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
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-lg text-ink">Classification</h2>
          <Link
            href="/admin/catalogue"
            className="text-xs text-ink-muted hover:text-ink underline underline-offset-4 transition-colors"
          >
            Manage categories, places &amp; themes →
          </Link>
        </div>

        {/* Who painted it.

            The schema has always required this and nothing ever asked:
            every new work was attributed to whichever artist the database
            returned first, which was invisible while the gallery
            represented one painter and wrong the moment it represented
            two. */}
        <Field label="Artist" htmlFor="artistId">
          <select
            id="artistId"
            name="artistId"
            required
            value={selectedArtistId}
            onChange={(e) => setSelectedArtistId(e.target.value)}
            className={inputClass}
          >
            {artists.length === 0 && <option value="">No artists yet</option>}
            {artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nameEn}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <Field label="Category" htmlFor="categoryId">
              <select
                id="categoryId"
                name="categoryId"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className={inputClass}
              >
                <option value="">None</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="button"
              onClick={() =>
                setQuickOpen((prev) => (prev === "category" ? null : "category"))
              }
              className="mt-1.5 text-xs font-medium text-[#1E2557] hover:underline underline-offset-4"
            >
              {quickOpen === "category" ? "Close" : "+ Add category"}
            </button>
          </div>

          <div>
            <Field label="Place" htmlFor="placeId">
              <select
                id="placeId"
                name="placeId"
                value={selectedPlaceId}
                onChange={(e) => setSelectedPlaceId(e.target.value)}
                className={inputClass}
              >
                <option value="">None</option>
                {placeOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="button"
              onClick={() =>
                setQuickOpen((prev) => (prev === "place" ? null : "place"))
              }
              className="mt-1.5 text-xs font-medium text-[#1E2557] hover:underline underline-offset-4"
            >
              {quickOpen === "place" ? "Close" : "+ Add place"}
            </button>
          </div>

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

          <Field
            label="Display orientation"
            htmlFor="orientation"
            hint="Crops all photographs of this piece consistently."
          >
            <select
              id="orientation"
              name="orientation"
              defaultValue={defaults.orientation ?? "AUTO"}
              className={inputClass}
            >
              <option value="AUTO">Auto (match first image)</option>
              <option value="PORTRAIT">Portrait (4:5)</option>
              <option value="LANDSCAPE">Landscape (4:3)</option>
              <option value="SQUARE">Square (1:1)</option>
            </select>
          </Field>
        </div>

        <fieldset className="mt-6">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <legend className={labelClass + " !mb-0"}>Themes</legend>
            <button
              type="button"
              onClick={() =>
                setQuickOpen((prev) => (prev === "theme" ? null : "theme"))
              }
              className="text-xs font-medium text-[#1E2557] hover:underline underline-offset-4"
            >
              {quickOpen === "theme" ? "Close" : "+ Add theme"}
            </button>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {themeOptions.map((t) => {
              const checked = selectedThemeIds.includes(t.id);
              return (
                <label key={t.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="themeIds"
                    value={t.id}
                    checked={checked}
                    onChange={(e) => {
                      setSelectedThemeIds((prev) =>
                        e.target.checked
                          ? [...prev, t.id]
                          : prev.filter((id) => id !== t.id),
                      );
                    }}
                  />
                  {t.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <div className="flex items-center justify-between gap-4 mb-2">
            <legend className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Badges
            </legend>
            <Link
              href="/admin/badges"
              className="text-xs font-medium text-[#1E2557] hover:underline underline-offset-4"
            >
              Manage badges →
            </Link>
          </div>
          {badges.length === 0 ? (
            <p className="text-xs text-ink-faint">
              No badges yet. Create one on the badges screen and it will
              appear here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {badges.map((b) => {
                const checked = selectedBadgeIds.includes(b.id);
                return (
                  <label
                    key={b.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      name="badgeIds"
                      value={b.id}
                      checked={checked}
                      onChange={(e) =>
                        setSelectedBadgeIds((prev) =>
                          e.target.checked
                            ? [...prev, b.id]
                            : prev.filter((id) => id !== b.id),
                        )
                      }
                    />
                    <BadgePill
                      badge={{
                        id: b.id,
                        nameEn: b.nameEn,
                        nameNe: null,
                        tone: b.tone,
                      }}
                      locale="en"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        {/* The home page.

            Separate from badges: a badge is a label a visitor reads on the
            card, this decides whether the piece is on the front page at
            all. Before this existed the home page showed whatever had been
            published most recently, so the gallery's shop window re-ordered
            itself every time anything was added. */}
        <fieldset className="border border-line p-5 space-y-3">
          <legend className="px-2 text-sm uppercase tracking-wider text-ink-faint">
            Home page
          </legend>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="featured"
              defaultChecked={defaults.featured}
            />
            Feature this work on the home page
          </label>

          <Field
            label="Order"
            htmlFor="featuredPosition"
            hint="Lower numbers come first. Leave at 0 and the newest featured work leads."
          >
            <input
              id="featuredPosition"
              name="featuredPosition"
              type="number"
              min={0}
              max={9999}
              defaultValue={defaults.featuredPosition ?? 0}
              className={`${inputClass} max-w-32`}
            />
          </Field>

          <p className="text-xs text-ink-faint">
            Only AVAILABLE work is featured. If fewer are chosen than the row
            holds, the most recent work fills the rest.
          </p>
        </fieldset>

        {quickOpen && (
          <QuickTaxonomyAddBox
            kind={quickOpen}
            onClose={() => setQuickOpen(null)}
            onCreated={(item) => {
              if (quickOpen === "category") {
                setCategoryOptions((prev) => [...prev, item]);
                setSelectedCategoryId(item.id);
              } else if (quickOpen === "place") {
                setPlaceOptions((prev) => [...prev, item]);
                setSelectedPlaceId(item.id);
              } else {
                setThemeOptions((prev) => [...prev, item]);
                setSelectedThemeIds((prev) => [...prev, item.id]);
              }
              setQuickOpen(null);
            }}
          />
        )}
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
              value={priceNpr}
              onChange={(e) => setPriceNpr(e.target.value)}
              className={inputClass}
            />
          </Field>

          {/*
            The "was" price, and the badge it produces.

            The percentage is NOT a field. It is computed from these two
            by the same helper the shop uses, and shown here as you type —
            so an editor sets the saving by setting the prices, and the
            figure a buyer sees cannot disagree with the figure the
            gallery meant.
          */}
          <Field
            label="Was (NPR)"
            htmlFor="compareAtNpr"
            errors={err("compareAtNpr")}
            hint="Leave blank for no discount. Must be above the price."
          >
            <input
              id="compareAtNpr"
              name="compareAtNpr"
              type="number"
              min="0"
              step="1"
              value={compareAtNpr}
              onChange={(e) => setCompareAtNpr(e.target.value)}
              className={inputClass}
            />
            <div className="mt-2 flex items-center gap-3">
              {discount ? (
                <>
                  <DiscountBadge
                    percent={discount.percent}
                    locale="en"
                    className="block h-14 w-14 shrink-0"
                  />
                  <p className="text-xs text-ink-muted">
                    {discount.percent}% off — the buyer keeps{" "}
                    <span className="tabular-nums">
                      NPR {discount.savingNpr.toLocaleString("en-IN")}
                    </span>
                    .
                  </p>
                </>
              ) : (
                <p className="text-xs text-ink-faint">
                  {compareAtNpr.trim() === ""
                    ? "No discount badge."
                    : "No badge: the “was” price must be above the price, and the saving at least 1%."}
                </p>
              )}
            </div>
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

function QuickTaxonomyAddBox({
  kind,
  onClose,
  onCreated,
}: {
  kind: TaxonomyKind;
  onClose: () => void;
  onCreated: (item: { id: string; label: string }) => void;
}) {
  const [nameEn, setNameEn] = useState("");
  const [nameNe, setNameNe] = useState("");
  const [province, setProvince] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startTransition] = useTransition();

  const heading =
    kind === "category"
      ? "Quick add category"
      : kind === "place"
        ? "Quick add place"
        : "Quick add theme";

  function handleAdd() {
    setError(null);
    startTransition(async () => {
      const result = await quickCreateTaxonomyAction({
        kind,
        nameEn,
        nameNe,
        province: kind === "place" ? province : undefined,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onCreated(result.item);
    });
  }

  return (
    <div className="mt-5 border border-[#1E2557]/25 bg-paper-sunk p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">{heading}</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-ink-muted hover:text-ink transition-colors"
        >
          Cancel
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Name (English)" htmlFor={`quick-${kind}-en`}>
          <input
            id={`quick-${kind}-en`}
            type="text"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder={
              kind === "category"
                ? "e.g. Watercolour"
                : kind === "place"
                  ? "e.g. Bandipur"
                  : "e.g. Monsoon"
            }
            className={inputClass}
          />
        </Field>

        <Field label="Name (Nepali)" htmlFor={`quick-${kind}-ne`}>
          <input
            id={`quick-${kind}-ne`}
            type="text"
            lang="ne"
            value={nameNe}
            onChange={(e) => setNameNe(e.target.value)}
            className={inputClass}
          />
        </Field>

        {kind === "place" && (
          <Field label="Province" htmlFor="quick-place-province">
            <select
              id="quick-place-province"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className={inputClass}
            >
              <option value="">Optional</option>
              {PROVINCES.map((p) => (
                <option key={p.code} value={p.nameEn}>
                  {p.nameEn}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleAdd}
          disabled={saving}
          className="bg-[#1E2557] text-white px-4 py-2 text-xs font-medium hover:bg-[#171d45] transition-colors disabled:opacity-60"
        >
          {saving ? "Adding…" : `Save ${kind}`}
        </button>
      </div>
    </div>
  );
}
