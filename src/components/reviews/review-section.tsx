import type { Locale } from "@/i18n/routing";
import { listReviews, reviewSummary } from "@/lib/reviews/queries";
import { readSessionUser } from "@/lib/auth/session";
import { Stars } from "./stars";
import { ReviewForm } from "./review-form";
import { ReviewSlider } from "./review-slider";

/**
 * What other people made of this piece.
 *
 * A server component: the reviews and the average are read on the
 * server and arrive with the HTML, which is what lets them be indexed
 * and what keeps a page with thirty reviews from being thirty client
 * renders. Only the form is interactive.
 *
 * `readSessionUser` rather than `getCurrentUser`: the latter may rotate
 * the refresh token, and writing a cookie during a render throws. The
 * caller must keep this inside a Suspense boundary — it reads a cookie,
 * and without one the whole page stops being prerenderable.
 *
 * And NOT `peekSessionUser`, which this used until it was caught telling
 * a signed-in customer to create an account. Peek stops at the access
 * token, which lapses after fifteen minutes, so anyone who had been
 * reading the page for a while was shown the "please create an account"
 * dialog — and the submit button's own guard then blocked the form, so
 * the server action that would have accepted the review never ran. Read
 * validates the refresh token and writes nothing.
 */
export async function ReviewSection({
  artworkId,
  locale,
}: {
  artworkId: string;
  locale: Locale;
}) {
  const ne = locale === "ne";
  const [summary, reviews, user] = await Promise.all([
    reviewSummary(artworkId),
    listReviews(artworkId),
    readSessionUser(),
  ]);

  return (
    <section className="border-t border-line pt-12 mt-16">
      <h2 className="text-2xl text-ink mb-6">
        {ne ? "समीक्षाहरू" : "Reviews"}
      </h2>

      {summary.average !== null ? (
        <div className="flex flex-wrap items-center gap-3 mb-8">
          <Stars rating={summary.average} locale={locale} size={20} />
          <p className="text-sm text-ink">
            <span className="tabular-nums">{summary.average}</span>
            <span className="text-ink-faint">
              {" "}
              ·{" "}
              {ne
                ? `${summary.count} समीक्षा`
                : `${summary.count} review${summary.count === 1 ? "" : "s"}`}
            </span>
          </p>
        </div>
      ) : (
        <p className="text-sm text-ink-muted mb-8">
          {ne
            ? "यो कलाकृतिको अहिलेसम्म कुनै समीक्षा छैन। पहिलो तपाईं हुनुहोस्।"
            : "No reviews of this piece yet. Yours would be the first."}
        </p>
      )}

      {reviews.length > 0 && (
        <div className="mb-12">
          <ReviewSlider reviews={reviews} locale={locale} />
        </div>
      )}

      <div className="max-w-lg">
        <h3 className="text-lg text-ink mb-4">
          {ne ? "आफ्नो समीक्षा लेख्नुहोस्" : "Write a review"}
        </h3>
        <ReviewForm
          artworkId={artworkId}
          locale={locale}
          signedIn={Boolean(user)}
        />
      </div>
    </section>
  );
}
