"use client";

import { useActionState, useRef } from "react";
import Image from "next/image";
import {
  removeCommissionImageAction,
  uploadCommissionImageAction,
  type CommissionMediaState,
} from "@/lib/commissions/actions";
import { FormError } from "@/components/ui/field";
import type { CommissionImage } from "@/lib/commissions/queries";

/**
 * Photographs of one commission.
 *
 * Plain `next/image` rather than `ProtectedImage`: this is the admin, the
 * person looking is the person who owns the file, and the right-click they
 * want here is "save image as".
 *
 * The in-situ checkbox is the one piece of metadata worth collecting at
 * upload time — the photograph of the piece on the client's wall is the one
 * that sells the next commission, and it is shown last on the public page.
 */
export function CommissionImages({
  commissionId,
  images,
}: {
  commissionId: string;
  images: CommissionImage[];
}) {
  const [state, formAction, pending] = useActionState<
    CommissionMediaState,
    FormData
  >(uploadCommissionImageAction.bind(null, commissionId), {});

  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <section>
      <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
        Photographs
      </h2>

      {images.length === 0 ? (
        <p className="text-sm text-ink-muted mb-6">
          Nothing uploaded yet. A commission with no photograph is invisible
          on the portfolio page.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4 mb-6">
          {images.map((image) => (
            <li key={image.id} className="border border-line bg-paper p-2">
              <div className="relative aspect-square bg-paper-sunk">
                <Image
                  src={image.thumbUrl ?? image.url}
                  alt=""
                  fill
                  sizes="200px"
                  className="object-cover"
                />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-ink-faint">
                  {image.inSitu ? "In situ" : "Studio"}
                </span>
                <form
                  action={removeCommissionImageAction.bind(
                    null,
                    commissionId,
                    image.id,
                  )}
                >
                  <button
                    type="submit"
                    className="text-xs text-danger hover:underline underline-offset-4"
                  >
                    Remove
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        action={(formData) => {
          formAction(formData);
          // Clearing the input is what makes a second upload possible
          // without re-picking the same file first.
          if (fileInput.current) fileInput.current.value = "";
        }}
        className="space-y-3 max-w-md"
      >
        <FormError message={state.error} />

        <input
          ref={fileInput}
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
          required
          className="w-full text-sm text-ink-muted file:mr-3 file:border file:border-line file:bg-paper file:px-4 file:py-2 file:text-sm file:text-ink"
        />

        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <input type="checkbox" name="inSitu" />
          On the client&rsquo;s wall (shown last)
        </label>

        <button
          type="submit"
          disabled={pending}
          className="border border-line px-5 py-2.5 text-sm text-ink hover:border-ink transition-colors disabled:opacity-60"
        >
          {pending ? "Uploading…" : "Upload"}
        </button>
      </form>
    </section>
  );
}
