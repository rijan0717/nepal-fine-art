"use client";

import { useActionState, useState } from "react";
import { Field, FormError, inputClass, labelClass } from "@/components/ui/field";
import { RichTextEditor } from "./rich-text-editor";
import { FeaturedImageField, GalleryField } from "./image-field";
import { slugify } from "@/lib/cms/slug";
import type { CmsState, ContentKind } from "@/lib/cms/actions";

/**
 * The editor screen for a post or a page.
 *
 * One component for both. They differ only in tags and in the URL the slug
 * preview shows, and two near-identical forms would drift apart the first
 * time one of them was fixed.
 */

export type ContentDefaults = {
  id: string | null;
  title: string;
  slug: string;
  featuredImage: string | null;
  galleryJson: string | null;
  body: string;
  status: "DRAFT" | "PUBLISHED";
  tags: string;
};

export function ContentForm({
  kind,
  action,
  defaults,
}: {
  kind: ContentKind;
  action: (prev: CmsState, formData: FormData) => Promise<CmsState>;
  defaults: ContentDefaults;
}) {
  const [state, formAction, pending] = useActionState<CmsState, FormData>(
    action,
    {},
  );

  const [title, setTitle] = useState(defaults.title);
  const [slug, setSlug] = useState(defaults.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(defaults.slug));

  // The slug follows the title until someone edits it, then it stops —
  // changing a published URL because a typo was fixed in the headline
  // would break every link already shared.
  const effectiveSlug = slugTouched ? slug : slugify(title);
  const publicPath = kind === "post" ? `/blog/${effectiveSlug}` : `/${effectiveSlug}`;

  const f = state.fieldErrors;

  return (
    <form action={formAction} className="space-y-8">
      <FormError message={state.error} />
      {state.ok && (
        <p role="status" className="border-l-2 border-available bg-paper p-4 text-sm text-ink">
          Saved.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr] items-start">
        <div className="space-y-6">
          <Field label="Title" htmlFor="cms-title" errors={f?.title}>
            <input
              id="cms-title"
              name="title"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field
            label="Slug"
            htmlFor="cms-slug"
            hint={
              effectiveSlug
                ? `Published at ${publicPath}`
                : "A Devanagari title produces no slug — type a Latin one."
            }
            errors={f?.slug}
          >
            <input
              id="cms-slug"
              name="slug"
              value={effectiveSlug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value);
              }}
              spellCheck={false}
              className={`${inputClass} font-mono text-xs`}
            />
          </Field>

          <div>
            <p className={labelClass}>Body</p>
            <RichTextEditor
              name="body"
              initialHtml={defaults.body}
              placeholder="Write the post…"
            />
          </div>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-8">
          <div>
            <label className={labelClass} htmlFor="cms-status">
              Status
            </label>
            <select
              id="cms-status"
              name="status"
              defaultValue={defaults.status}
              className={inputClass}
            >
              <option value="DRAFT">Draft — not visible to anyone</option>
              <option value="PUBLISHED">Published — live on the site</option>
            </select>
          </div>

          {kind === "post" && (
            <Field
              label="Tags"
              htmlFor="cms-tags"
              hint="Comma separated. Duplicates and blanks are dropped."
              errors={f?.tags}
            >
              <input
                id="cms-tags"
                name="tags"
                defaultValue={defaults.tags}
                placeholder="Pokhara, landscape, acrylic"
                className={inputClass}
              />
            </Field>
          )}

          <FeaturedImageField
            name="featuredImage"
            initialUrl={defaults.featuredImage}
          />

          <GalleryField name="galleryJson" initialJson={defaults.galleryJson} />

          <button
            type="submit"
            disabled={pending}
            className="w-full bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
          >
            {pending ? "Saving…" : defaults.id ? "Save changes" : "Create"}
          </button>
        </aside>
      </div>
    </form>
  );
}
