import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { PublicPost } from "@/lib/cms/queries";
import { Reveal, Stagger, StaggerItem, Tap } from "@/components/animations";
import { CategoryRail, type RailItem } from "./category-rail";
import { getArtist } from "@/lib/artist/queries";
import { localise } from "@/lib/content/localise";

/**
 * The sections between the work and the contact form.
 *
 * Each one answers a question a visitor has before they will spend money
 * on an original painting from a gallery they have not heard of: who
 * made it, how do I know it is genuine, what else is here, how does it
 * reach me, and has anyone else trusted them.
 *
 * Kept in one file because they are a sequence rather than a library —
 * they are only ever used together, in this order, on this page.
 */

/** A heading and optional lead, set the same way in every section. */
function SectionHead({
  title,
  lead,
  id,
}: {
  title: string;
  lead?: string;
  id?: string;
}) {
  return (
    <Reveal direction="up" className="max-w-2xl mb-10">
      <h2 id={id} className="text-3xl text-ink">
        {title}
      </h2>
      {lead && <p className="mt-3 text-ink-muted">{lead}</p>}
    </Reveal>
  );
}

/** Who made the work. The single most common question about an unknown
 *  artist, and the one a catalogue cannot answer on its own. */
export async function ArtistIntro({ locale }: { locale: Locale }) {
  const t = await getTranslations("homeSections");
  const ne = locale === "ne";

  /**
   * The record first, the catalogue second.
   *
   * The introduction used to be four fixed strings and a grey panel, which
   * meant the gallery could not put the artist's own name or face on its own
   * home page. Now that /admin/artist writes the record, whatever is in it
   * wins — and the built-in wording still covers a gallery that has not
   * filled it in yet, so nothing is ever blank.
   */
  const artist = await getArtist();
  const name = artist ? localise(artist, "name", locale) : null;
  const bio = artist ? localise(artist, "bio", locale) : null;
  const statement = artist ? localise(artist, "statement", locale) : null;

  const heading = name?.value || t("artistTitle");
  const lead = statement?.value || t("artistLead");
  // The opening paragraph only: the home page is an introduction, and the
  // whole biography belongs on the artist page it links to.
  const body = bio?.value?.split(/\n\s*\n/)[0] || t("artistBody");

  // The `rise` class is gone from these sections: it is the CSS
  // scroll-timeline reveal, and leaving it on a section whose contents are
  // now revealed by motion would animate the same content twice, out of
  // step with itself.
  return (
    <section className="container-page section border-t border-line">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16 items-center">
        {/* A portrait slot, ready for a real photograph. Until one exists
            it is a tone rather than a stock image — an invented face on an
            artist's page would be worse than none. */}
        <Reveal direction="left">
          <div className="relative aspect-[4/5] w-full max-w-xs mx-auto lg:mx-0 bg-paper-deep">
            {artist?.photoUrl ? (
              <Image
                src={artist.photoUrl}
                alt={name?.value ?? ""}
                fill
                sizes="(min-width: 1024px) 20rem, 80vw"
                className="object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="absolute inset-0 grid place-items-center text-xs uppercase tracking-wider text-ink-faint"
              >
                {ne ? "कलाकारको तस्बिर" : "Portrait to come"}
              </span>
            )}
          </div>
        </Reveal>

        <Reveal direction="right">
          <p className="text-xs uppercase tracking-[0.14em] text-ink-faint mb-4">
            {t("artistEyebrow")}
          </p>
          <h2 lang={name?.lang} className="text-3xl text-ink mb-5">
            {heading}
          </h2>
          <p lang={statement?.value ? statement.lang : undefined} className="text-lg text-ink-muted mb-4">
            {lead}
          </p>
          <p lang={bio?.value ? bio.lang : undefined} className="text-ink-muted mb-7 whitespace-pre-line">
            {body}
          </p>
          <Link
            href="/artist"
            className="inline-flex items-center gap-2 text-sm text-ink border-b border-line hover:border-ink transition-colors pb-0.5"
          >
            {t("artistLink")}
            <span aria-hidden="true" className="text-ink-faint">→</span>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * Browse by category, as a rail of pictures.
 *
 * This replaced a three-step explainer about certificates of
 * authenticity. That text answered a real question, but it answered it
 * with three paragraphs in the middle of a gallery — and the question
 * only occurs to somebody who is already close to buying. It still lives
 * on /verify and on the artwork pages, where it is being asked.
 *
 * What goes here instead is the thing a visitor actually wants at this
 * point in the page: more ways in. Categories carry their own cover
 * photograph, so this is a row of paintings rather than a row of words.
 */
export async function CategoryRailSection({
  locale,
  items,
}: {
  locale: Locale;
  items: RailItem[];
}) {
  const t = await getTranslations("homeSections");
  const ne = locale === "ne";

  if (items.length === 0) return null;

  return (
    <section className="bg-paper-sunk border-y border-line">
      <div className="container-page section">
        <SectionHead title={t("railTitle")} lead={t("railLead")} />

        <CategoryRail
          items={items}
          labels={{
            // Nepali does not inflect the noun for number here; English
            // does, and "1 works" is the kind of detail that makes a page
            // look unfinished.
            works: ne ? "{n} कलाकृति" : "{n} works",
            work: ne ? "{n} कलाकृति" : "{n} work",
          }}
        />
      </div>
    </section>
  );
}

/** Where the work comes from. A map is the clearest way to say "these
 *  are real places", which is most of the appeal. */
export async function MapPreview({ locale }: { locale: Locale }) {
  const t = await getTranslations("homeSections");
  const ne = locale === "ne";

  return (
    <section className="container-page section">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16 items-center">
        {/* The mirror of ArtistIntro above: there the picture is on the
            left and arrives from the left, here it is on the right and
            arrives from the right, so alternating sections alternate
            their movement too. */}
        <Reveal direction="left">
          <h2 className="text-3xl text-ink mb-4">{t("mapTitle")}</h2>
          <p className="text-ink-muted mb-7">{t("mapLead")}</p>
          <Link
            href="/artworks"
            className="inline-flex items-center gap-2 text-sm text-ink border-b border-line hover:border-ink transition-colors pb-0.5"
          >
            {t("mapLink")}
            <span aria-hidden="true" className="text-ink-faint">→</span>
          </Link>
        </Reveal>

        {/* The interactive map is not built yet, so this is honest about
            being a placeholder rather than a broken control. */}
        <Reveal direction="right">
          <div className="relative aspect-[4/3] bg-paper-deep border border-line grid place-items-center">
            <p className="text-sm text-ink-faint px-6 text-center">
              {ne
                ? "अन्तर्क्रियात्मक नक्सा तयार हुँदैछ।"
                : "The interactive map is in progress."}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** The journal, if anything is published. Hidden entirely when empty —
 *  an empty "Latest writing" heading advertises neglect. */
export async function JournalPreview({
  posts,
  locale,
}: {
  posts: PublicPost[];
  locale: Locale;
}) {
  if (posts.length === 0) return null;

  const t = await getTranslations("homeSections");
  const dates = new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <section className="container-page section border-t border-line">
      <div className="flex items-end justify-between gap-6 mb-10">
        <SectionHead title={t("journalTitle")} lead={t("journalLead")} />
        <Link
          href="/blog"
          className="shrink-0 mb-10 text-sm text-ink-muted hover:text-ink underline underline-offset-4"
        >
          {t("journalAll")}
        </Link>
      </div>

      <Stagger as="ul" className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {posts.slice(0, 3).map((post) => (
          <StaggerItem key={post.slug} as="li" direction="up">
            <Tap>
            <Link
              href={{ pathname: "/blog/[slug]", params: { slug: post.slug } }}
              className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <div className="relative aspect-[3/2] bg-paper-deep overflow-hidden mb-4">
                {post.featuredImage && (
                  <Image
                    src={post.featuredImage}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 90vw"
                    loading="lazy"
                    className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                )}
              </div>
              {post.publishedAt && (
                <p className="text-xs uppercase tracking-wider text-ink-faint mb-1">
                  {dates.format(post.publishedAt)}
                </p>
              )}
              <h3 className="text-xl text-ink group-hover:text-deep transition-colors">
                {post.title}
              </h3>
              <p className="mt-1 text-sm text-ink-muted">{post.excerpt}</p>
            </Link>
            </Tap>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

/**
 * Shipping and framing, as a bento.
 *
 * Both are the questions that stop a purchase at the last moment, and
 * both were previously answered nowhere a buyer would look before
 * reaching checkout.
 *
 * WHY THE TILES ARE DIFFERENT SIZES. These four facts are not of equal
 * weight. "Will it arrive intact" is the one that stops the sale, and
 * four identical columns said the opposite — that packing, framing and
 * returns are all equally worth a glance, which in practice means none
 * of them gets one. The grid now says which to read first by making it
 * the biggest thing on the row.
 *
 * HOW THE SPANS ADD UP. Four columns by two rows is eight cells: the
 * lead tile takes four of them (two by two), the second takes two, and
 * the last two take one each. Change a span and the grid will leave a
 * hole, so the arithmetic is written out in `TILES` rather than left
 * for a reader to work out from the class strings.
 *
 * Below `lg` none of this applies — the spans are all `lg:` prefixed
 * and the tiles fall back to one column, then two. A bento on a phone is
 * a list with extra steps.
 */
export async function ShippingAndFraming() {
  const t = await getTranslations("homeSections");

  const TILES = [
    { key: "shipPack", span: "lg:col-span-2 lg:row-span-2", lead: true },
    { key: "shipFrame", span: "lg:col-span-2", lead: false },
    { key: "shipNepal", span: "", lead: false },
    { key: "shipReturns", span: "", lead: false },
  ] as const;

  return (
    <section className="bg-paper-sunk border-y border-line">
      <div className="container-page section">
        <SectionHead title={t("shipTitle")} lead={t("shipLead")} />

        {/* The per-item delay that used to be computed here (`idx * 70`)
            is the Stagger's job, so adding a fifth fact no longer means
            remembering to keep the arithmetic right.

            `auto-rows-fr` so the two rows are equal and the lead tile
            spanning both of them is exactly twice their height; without
            it the row heights follow their content and the big tile
            stops lining up with the small ones beside it. */}
        <Stagger
          as="dl"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-fr"
        >
          {TILES.map(({ key, span, lead }) => (
            <StaggerItem
              key={key}
              direction="up"
              className={`${span} border border-line bg-paper p-6 lg:p-7 flex flex-col justify-end`}
            >
              <dt
                className={
                  lead
                    ? "text-2xl lg:text-3xl text-ink mb-3"
                    : "text-lg text-ink mb-2"
                }
              >
                {t(`${key}Title`)}
              </dt>
              <dd
                className={
                  lead ? "text-base text-ink-muted" : "text-sm text-ink-muted"
                }
              >
                {t(`${key}Body`)}
              </dd>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/**
 * Press.
 *
 * Real quotations only — there are none yet, so this renders nothing
 * rather than inventing praise. Invented testimonials on a gallery
 * selling provenance would undercut the thing being sold.
 */
export async function PressStrip({
  quotes,
}: {
  quotes: { quote: string; source: string }[];
}) {
  if (quotes.length === 0) return null;

  const t = await getTranslations("homeSections");

  return (
    <section className="container-page section border-t border-line">
      <SectionHead title={t("pressTitle")} />
      <Stagger as="ul" className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
        {quotes.map((q) => (
          <StaggerItem key={q.source} as="li" direction="up">
            <figure>
              <blockquote className="text-lg text-ink">
                &ldquo;{q.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-3 text-xs uppercase tracking-wider text-ink-faint">
                {q.source}
              </figcaption>
            </figure>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
