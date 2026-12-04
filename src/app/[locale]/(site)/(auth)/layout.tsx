import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { listFeatured } from "@/lib/artworks/queries";
import { localise } from "@/lib/content/localise";
import { ProtectedImage } from "@/components/gallery/protected-image";
import { BrandMark } from "@/components/layout/brand-mark";

/**
 * Sign in and sign up: the form on the left, the work on the right.
 *
 * The form used to sit alone in a narrow column in the middle of an empty
 * page, which is the default shape of an auth screen and tells a visitor
 * nothing about where they are. The right-hand panel is the gallery's
 * actual argument for having an account — these are the paintings.
 *
 * The panel is DECORATIVE and marked so. Every piece on it is reachable
 * from the gallery, the images carry no alt text and the column is hidden
 * from assistive technology: a screen-reader user signing in does not want
 * four artwork titles read out before reaching the email field. It is also
 * hidden below `lg`, where the form needs the whole screen.
 *
 * `ProtectedImage` rather than a plain one, for the same reason it is used
 * everywhere else artwork appears — the right-click, drag and print
 * protections are not something to drop just because the page is a form.
 */
export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  /**
   * The locale comes from the ROUTE, not from the request.
   *
   * `currentLocale()` reads the request's headers, which is a runtime
   * read — and a runtime read in a layout opts every page beneath it out
   * of prerendering. Sign-in and registration are dynamic anyway because
   * they check the session, but "forgot password" and "reset password"
   * are static pages, and they were being dragged dynamic by this layout
   * until the locale came from params instead.
   */
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  setRequestLocale(raw);

  const locale = raw as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });

  // Four is what the grid holds. Pieces without a photograph would leave a
  // hole in it, so only photographed work is asked for.
  const featured = (await listFeatured(8))
    .filter((artwork) => artwork.images[0]?.url)
    .slice(0, 4);

  return (
    <div className="grid min-h-[calc(100vh-8rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-6 py-16">
        {/* The form keeps its own measure rather than stretching to the
            half-width column: a 60-character line is no easier to read
            because there is room for it. */}
        <div className="w-full max-w-sm">
          <BrandMark size={56} className="mb-8" />
          {children}
        </div>
      </div>

      {featured.length > 0 && (
        <aside
          aria-hidden="true"
          className="relative hidden lg:block bg-paper-sunk overflow-hidden"
        >
          <div className="grid h-full grid-cols-2 grid-rows-2 gap-2 p-2">
            {featured.map((artwork, i) => {
              const image = artwork.images[0];
              const title = localise(artwork, "title", locale);
              return (
                <div
                  key={artwork.id}
                  className="relative bg-paper-deep overflow-hidden"
                >
                  <ProtectedImage
                    src={image.url}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 25vw, 0px"
                    placeholder={image.blurDataUrl ? "blur" : undefined}
                    blurDataURL={image.blurDataUrl ?? undefined}
                    focalX={image.focalX}
                    focalY={image.focalY}
                    // The first tile is the largest thing on this half of
                    // the screen, so it is worth fetching early; the rest
                    // can wait behind the form.
                    priority={i === 0}
                    className="object-cover"
                  />
                  <span className="sr-only">{title.value}</span>
                </div>
              );
            })}
          </div>

          {/* One line over the grid, legible on whatever is behind it. */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent p-8">
            <p className="text-paper text-lg max-w-sm">{t("panelLead")}</p>
          </div>
        </aside>
      )}
    </div>
  );
}
