import type { Locale } from "@/i18n/routing";
import { listHomeReviews } from "@/lib/reviews/queries";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { ReviewSlider } from "./review-slider";

/**
 * What buyers said, on the front page.
 *
 * Only reviews placed on the home page appear here — four stars and up
 * automatically, and whatever an editor has promoted or withdrawn since.
 * Nothing on this band is chosen by this component; it asks for the
 * reviews the gallery has decided belong here and shows them.
 *
 * Renders NOTHING when there are none. An empty "What people say"
 * heading over a blank strip advertises that nobody has said anything.
 */
export async function HomeReviews({ locale }: { locale: Locale }) {
  const reviews = await listHomeReviews();
  if (reviews.length === 0) return null;

  const ne = locale === "ne";

  return (
    <section className="container-page py-16 border-t border-line">
      <h2 className="text-3xl text-ink mb-8">
        {ne ? "ग्राहकहरूले भनेका कुरा" : "What collectors say"}
      </h2>

      <ScrollReveal>
        <ReviewSlider
        locale={locale}
        reviews={reviews.map((review) => ({
          id: review.id,
          rating: review.rating,
          body: review.body,
          author: review.author,
          createdAt: review.createdAt,
          // Which piece it was about. The home page has no other way of
          // telling, and a review floating free of its subject is a
          // quote on a wall.
          subtitle: review.artwork?.title || undefined,
        }))}
        />
      </ScrollReveal>
    </section>
  );
}
