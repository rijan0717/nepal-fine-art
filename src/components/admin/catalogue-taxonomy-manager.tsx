"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  createCategoryAction,
  createPlaceAction,
  createThemeAction,
  deleteTaxonomyAction,
  updateCategoryImageAction,
  type TaxonomyActionState,
  type TaxonomyKind,
} from "@/lib/admin/taxonomy-actions";
import { DISTRICTS, PROVINCES } from "@/lib/shipping/nepal";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";

export type CategoryRow = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  slugEn: string;
  descriptionEn: string | null;
  coverImageUrl: string | null;
  position: number;
  artworkCount: number;
};

export type PlaceRow = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  slugEn: string;
  province: string | null;
  district: string | null;
  descriptionEn: string | null;
  artworkCount: number;
};

export type ThemeRow = {
  id: string;
  nameEn: string;
  nameNe: string | null;
  slugEn: string;
  descriptionEn: string | null;
  position: number;
  artworkCount: number;
};

const ALL_DISTRICTS = Object.values(DISTRICTS).flat().sort();

export function CatalogueTaxonomyManager({
  initialTab,
  categories,
  places,
  themes,
}: {
  initialTab: TaxonomyKind;
  categories: CategoryRow[];
  places: PlaceRow[];
  themes: ThemeRow[];
}) {
  const [tab, setTab] = useState<TaxonomyKind>(initialTab);

  const tabs: { key: TaxonomyKind; label: string; count: number }[] = [
    { key: "category", label: "Categories", count: categories.length },
    { key: "place", label: "Places", count: places.length },
    { key: "theme", label: "Themes", count: themes.length },
  ];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Catalogue taxonomy sections"
        className="mb-6 flex flex-wrap gap-2 border-b border-line pb-3"
      >
        {tabs.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#1E2557] text-white"
                  : "border border-line bg-paper text-ink-muted hover:border-ink hover:text-ink"
              }`}
            >
              {item.label} ({item.count})
            </button>
          );
        })}
      </div>

      {tab === "category" && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] items-start">
          <CategoryThemeForm
            kind="category"
            heading="Add category"
            subtitle="Used to classify artwork mediums or formats (e.g. Paintings, Sketches, Prints)."
            action={createCategoryAction}
            submitLabel="Add category"
          />
          <SimpleTaxonomyTable
            kind="category"
            emptyText="No categories added yet."
            rows={categories}
          />
        </div>
      )}

      {tab === "place" && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] items-start">
          <PlaceForm />
          <PlacesTable rows={places} />
        </div>
      )}

      {tab === "theme" && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] items-start">
          <CategoryThemeForm
            kind="theme"
            heading="Add theme"
            subtitle="Subjects or motifs across artworks (e.g. Himalaya, Festivals, Heritage)."
            action={createThemeAction}
            submitLabel="Add theme"
          />
          <SimpleTaxonomyTable
            kind="theme"
            emptyText="No themes added yet."
            rows={themes}
          />
        </div>
      )}
    </div>
  );
}

function CategoryThemeForm({
  kind,
  heading,
  subtitle,
  action,
  submitLabel,
}: {
  kind: "category" | "theme";
  heading: string;
  subtitle: string;
  action: (
    prev: TaxonomyActionState,
    formData: FormData,
  ) => Promise<TaxonomyActionState>;
  submitLabel: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [state, formAction, pending] = useActionState(
    async (prev: TaxonomyActionState, formData: FormData) => {
      const res = await action(prev, formData);
      if (res.ok) {
        formRef.current?.reset();
        setCoverImageUrl("");
        setUploadError(null);
      }
      return res;
    },
    {},
  );

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setUploadError(data.error ?? "Could not upload image.");
      } else {
        setCoverImageUrl(data.url);
      }
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  const err = (field: string) => state.fieldErrors?.[field];
  const prefix = `${kind}-new`;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="border border-line bg-paper p-5 space-y-4"
    >
      <div>
        <h2 className="text-lg font-medium text-ink">{heading}</h2>
        <p className="text-xs text-ink-faint mt-1">{subtitle}</p>
      </div>

      <FormError message={state.error} />
      {state.ok && (
        <p
          role="status"
          className="border-l-2 border-accent bg-paper-sunk px-3 py-2 text-xs text-ink"
        >
          {state.ok}
        </p>
      )}

      <Field
        label="Name (English)"
        htmlFor={`${prefix}-nameEn`}
        errors={err("nameEn")}
      >
        <input
          id={`${prefix}-nameEn`}
          name="nameEn"
          required
          maxLength={120}
          placeholder={
            kind === "category" ? "e.g. Watercolour" : "e.g. Sacred Rivers"
          }
          className={inputClass}
          {...fieldAria(`${prefix}-nameEn`, Boolean(err("nameEn")))}
        />
      </Field>

      <Field
        label="Name (Nepali)"
        htmlFor={`${prefix}-nameNe`}
        errors={err("nameNe")}
      >
        <input
          id={`${prefix}-nameNe`}
          name="nameNe"
          lang="ne"
          maxLength={200}
          className={inputClass}
        />
      </Field>

      {kind === "category" && (
        <div>
          <Field
            label="Category image"
            htmlFor={`${prefix}-coverImageUrl`}
            errors={
              uploadError
                ? [uploadError]
                : err("coverImageUrl")
            }
            hint="Upload an image or paste an image URL."
          >
            <div className="space-y-2.5">
              {coverImageUrl && (
                <div className="flex items-center gap-3 border border-line bg-paper-sunk p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImageUrl}
                    alt="Category preview"
                    className="h-14 w-14 object-cover border border-line"
                  />
                  <button
                    type="button"
                    onClick={() => setCoverImageUrl("")}
                    className="text-xs text-danger hover:underline underline-offset-4"
                  >
                    Remove image
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer border border-line bg-paper-sunk px-3 py-2 text-xs font-medium text-ink hover:border-ink transition-colors">
                  {uploading ? "Uploading…" : "Upload image"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
              </div>

              <input
                id={`${prefix}-coverImageUrl`}
                name="coverImageUrl"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="/uploads/... or https://..."
                className={inputClass}
              />
            </div>
          </Field>
        </div>
      )}

      <Field
        label="Description (English)"
        htmlFor={`${prefix}-descriptionEn`}
        errors={err("descriptionEn")}
      >
        <textarea
          id={`${prefix}-descriptionEn`}
          name="descriptionEn"
          rows={2}
          maxLength={2000}
          className={inputClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Display order"
          htmlFor={`${prefix}-position`}
          hint="Lower shows first."
        >
          <input
            id={`${prefix}-position`}
            name="position"
            type="number"
            min={0}
            defaultValue={0}
            className={inputClass}
          />
        </Field>

        <Field
          label="URL slug"
          htmlFor={`${prefix}-slugEn`}
          hint="Optional; auto-generated."
        >
          <input
            id={`${prefix}-slugEn`}
            name="slugEn"
            maxLength={200}
            className={inputClass}
          />
        </Field>
      </div>

      <button
        type="submit"
        disabled={pending || uploading}
        className="w-full bg-[#1E2557] text-white px-4 py-2.5 text-sm font-medium hover:bg-[#171d45] transition-colors disabled:opacity-60"
      >
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

function PlaceForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [state, formAction, pending] = useActionState(
    async (prev: TaxonomyActionState, formData: FormData) => {
      const res = await createPlaceAction(prev, formData);
      if (res.ok) {
        formRef.current?.reset();
        setSelectedProvince("");
      }
      return res;
    },
    {},
  );

  const err = (field: string) => state.fieldErrors?.[field];
  const matchedProvince = PROVINCES.find((p) => p.nameEn === selectedProvince);
  const districtOptions = matchedProvince
    ? DISTRICTS[matchedProvince.code]
    : ALL_DISTRICTS;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="border border-line bg-paper p-5 space-y-4"
    >
      <div>
        <h2 className="text-lg font-medium text-ink">Add place</h2>
        <p className="text-xs text-ink-faint mt-1">
          Locations across Nepal featured in artworks and on the gallery map.
        </p>
      </div>

      <FormError message={state.error} />
      {state.ok && (
        <p
          role="status"
          className="border-l-2 border-accent bg-paper-sunk px-3 py-2 text-xs text-ink"
        >
          {state.ok}
        </p>
      )}

      <Field
        label="Place name (English)"
        htmlFor="place-new-nameEn"
        errors={err("nameEn")}
      >
        <input
          id="place-new-nameEn"
          name="nameEn"
          required
          maxLength={120}
          placeholder="e.g. Bandipur Bazaar"
          className={inputClass}
          {...fieldAria("place-new-nameEn", Boolean(err("nameEn")))}
        />
      </Field>

      <Field
        label="Place name (Nepali)"
        htmlFor="place-new-nameNe"
        errors={err("nameNe")}
      >
        <input
          id="place-new-nameNe"
          name="nameNe"
          lang="ne"
          maxLength={200}
          className={inputClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Province" htmlFor="place-new-province">
          <select
            id="place-new-province"
            name="province"
            value={selectedProvince}
            onChange={(e) => setSelectedProvince(e.target.value)}
            className={inputClass}
          >
            <option value="">Select province</option>
            {PROVINCES.map((p) => (
              <option key={p.code} value={p.nameEn}>
                {p.nameEn}
              </option>
            ))}
          </select>
        </Field>

        <Field label="District" htmlFor="place-new-district">
          <select
            id="place-new-district"
            name="district"
            defaultValue=""
            className={inputClass}
          >
            <option value="">Select district</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        label="Description (English)"
        htmlFor="place-new-descriptionEn"
        errors={err("descriptionEn")}
      >
        <textarea
          id="place-new-descriptionEn"
          name="descriptionEn"
          rows={2}
          maxLength={2000}
          className={inputClass}
        />
      </Field>

      <Field
        label="URL slug"
        htmlFor="place-new-slugEn"
        hint="Optional; auto-generated from place name."
      >
        <input
          id="place-new-slugEn"
          name="slugEn"
          maxLength={200}
          className={inputClass}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-[#1E2557] text-white px-4 py-2.5 text-sm font-medium hover:bg-[#171d45] transition-colors disabled:opacity-60"
      >
        {pending ? "Saving…" : "Add place"}
      </button>
    </form>
  );
}

function SimpleTaxonomyTable({
  kind,
  rows,
  emptyText,
}: {
  kind: "category" | "theme";
  rows: (CategoryRow | ThemeRow)[];
  emptyText: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="border border-line bg-paper p-8 text-center text-sm text-ink-muted">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="border border-line bg-paper overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {kind === "category" && (
              <th className="px-4 py-3 font-medium text-ink-muted">Image</th>
            )}
            <th className="px-4 py-3 font-medium text-ink-muted">Name</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Slug</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Order</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Artworks</th>
            <th className="px-4 py-3 font-medium text-ink-muted text-right">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-line last:border-0 align-top"
            >
              {kind === "category" && "coverImageUrl" in row && (
                <td className="px-4 py-3">
                  <CategoryRowImageControl
                    categoryId={row.id}
                    initialUrl={row.coverImageUrl}
                  />
                </td>
              )}
              <td className="px-4 py-3">
                <span className="font-medium text-ink">{row.nameEn}</span>
                {row.nameNe && (
                  <span lang="ne" className="block text-xs text-ink-faint">
                    {row.nameNe}
                  </span>
                )}
                {row.descriptionEn && (
                  <span className="block text-xs text-ink-muted mt-0.5 line-clamp-1">
                    {row.descriptionEn}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-ink-muted font-mono text-xs">
                {row.slugEn}
              </td>
              <td className="px-4 py-3 text-ink-muted tabular-nums">
                {row.position}
              </td>
              <td className="px-4 py-3 text-ink-muted tabular-nums">
                {row.artworkCount}
              </td>
              <td className="px-4 py-3 text-right">
                <DeleteTaxonomyButton
                  kind={kind}
                  id={row.id}
                  artworkCount={row.artworkCount}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryRowImageControl({
  categoryId,
  initialUrl,
}: {
  categoryId: string;
  initialUrl: string | null;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Upload failed");
        setBusy(false);
        return;
      }

      const uploadedUrl = data.url;
      startTransition(async () => {
        const saved = await updateCategoryImageAction(categoryId, uploadedUrl);
        if (!saved.ok) {
          setError(saved.error);
        } else {
          setImageUrl(saved.coverImageUrl);
        }
        setBusy(false);
      });
    } catch {
      setError("Upload failed");
      setBusy(false);
    } finally {
      event.target.value = "";
    }
  }

  function onRemove() {
    setError(null);
    setBusy(true);
    startTransition(async () => {
      const saved = await updateCategoryImageAction(categoryId, null);
      if (!saved.ok) {
        setError(saved.error);
      } else {
        setImageUrl(null);
      }
      setBusy(false);
    });
  }

  return (
    <div className="flex items-center gap-3 min-w-[10rem]">
      {imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={imageUrl}
          alt=""
          className="h-11 w-11 shrink-0 object-cover border border-line bg-paper-sunk"
        />
      ) : (
        <div className="h-11 w-11 shrink-0 border border-dashed border-line bg-paper-sunk grid place-items-center text-[10px] text-ink-faint">
          None
        </div>
      )}

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="cursor-pointer font-medium text-[#1E2557] hover:underline underline-offset-4">
            {busy ? "Saving…" : imageUrl ? "Change" : "Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={onFileChange}
              disabled={busy}
              className="sr-only"
            />
          </label>
          {imageUrl && !busy && (
            <button
              type="button"
              onClick={onRemove}
              className="text-danger hover:underline underline-offset-4"
            >
              Clear
            </button>
          )}
        </div>
        {error && <p className="text-[11px] text-danger">{error}</p>}
      </div>
    </div>
  );
}

function PlacesTable({ rows }: { rows: PlaceRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="border border-line bg-paper p-8 text-center text-sm text-ink-muted">
        No places added yet.
      </div>
    );
  }

  return (
    <div className="border border-line bg-paper overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="px-4 py-3 font-medium text-ink-muted">Place</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Region</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Slug</th>
            <th className="px-4 py-3 font-medium text-ink-muted">Artworks</th>
            <th className="px-4 py-3 font-medium text-ink-muted text-right">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-line last:border-0 align-top"
            >
              <td className="px-4 py-3">
                <span className="font-medium text-ink">{row.nameEn}</span>
                {row.nameNe && (
                  <span lang="ne" className="block text-xs text-ink-faint">
                    {row.nameNe}
                  </span>
                )}
                {row.descriptionEn && (
                  <span className="block text-xs text-ink-muted mt-0.5 line-clamp-1">
                    {row.descriptionEn}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-ink-muted text-xs">
                {[row.district, row.province].filter(Boolean).join(", ") || "—"}
              </td>
              <td className="px-4 py-3 text-ink-muted font-mono text-xs">
                {row.slugEn}
              </td>
              <td className="px-4 py-3 text-ink-muted tabular-nums">
                {row.artworkCount}
              </td>
              <td className="px-4 py-3 text-right">
                <DeleteTaxonomyButton
                  kind="place"
                  id={row.id}
                  artworkCount={row.artworkCount}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DeleteTaxonomyButton({
  kind,
  id,
  artworkCount,
}: {
  kind: TaxonomyKind;
  id: string;
  artworkCount: number;
}) {
  if (artworkCount > 0) {
    return (
      <span
        title={`Used by ${artworkCount} artwork${artworkCount === 1 ? "" : "s"}`}
        className="text-xs text-ink-faint"
      >
        In use
      </span>
    );
  }

  return (
    <form action={deleteTaxonomyAction.bind(null, kind, id)}>
      <button
        type="submit"
        className="border border-line px-2.5 py-1 text-xs text-danger hover:border-danger hover:bg-danger/5 transition-colors"
      >
        Remove
      </button>
    </form>
  );
}
