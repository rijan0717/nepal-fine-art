import Image from "next/image";
import type { GalleryImage } from "@/lib/cms/queries";

/**
 * Renders editor HTML.
 *
 * `dangerouslySetInnerHTML` is unavoidable for rich text, and it is only
 * safe because `sanitiseBody` ran before this was stored — never on the
 * way out. Sanitising here instead would mean every new render path had to
 * remember to do it, and one that forgot would be a stored-XSS hole.
 *
 * The prose styling lives in globals.css under `.cms-prose`, shared with
 * the editor, so what an author sees while writing is what a reader gets.
 */
export function ContentBody({ html }: { html: string }) {
  return (
    <div
      className="cms-prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Images attached to a post or page beyond the featured one. */
export function ContentGallery({ images }: { images: GalleryImage[] }) {
  if (images.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="sr-only">Gallery</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {images.map((image) => (
          <li key={image.url}>
            <figure className="m-0">
              <div className="relative aspect-[4/3] bg-paper-deep">
                <Image
                  src={image.url}
                  alt={image.alt}
                  fill
                  sizes="(min-width: 640px) 45vw, 90vw"
                  className="object-cover"
                />
              </div>
              {image.alt && (
                <figcaption className="mt-2 text-xs text-ink-faint">
                  {image.alt}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
