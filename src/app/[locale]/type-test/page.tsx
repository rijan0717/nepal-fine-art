import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Type specimen",
  robots: { index: false, follow: false },
};

type Locale = "en" | "ne";

/**
 * Internal type specimen. Renders the same components in both scripts side by
 * side so that clipping, baseline drift and line-height failures in Devanagari
 * are visible immediately rather than discovered during localisation QA.
 *
 * Not linked from the site and marked noindex. Delete before launch, or keep
 * it as a living reference — it is cheap either way.
 */

const copy = {
  en: {
    dir: "Latin — English",
    artist: "Bishnu Shree",
    theme: "Himalaya and Mountains",
    title: "Sunrise over Phewa Lake",
    medium: "Acrylic on canvas",
    size: "90 × 60 cm",
    year: "2026",
    available: "Available",
    sold: "Sold",
    addToCart: "Add to cart",
    enquire: "Enquire about this piece",
    story:
      "Painted from the eastern shore in the hour before the light reaches the water, when the Annapurna range is already bright and the lake is still holding the night. The fishermen are out by then, and their boats make the only marks on an otherwise unbroken surface.",
  },
  ne: {
    dir: "Devanagari — नेपाली",
    artist: "बिष्णु श्री",
    theme: "हिमाल र पर्वतहरू",
    title: "फेवा तालमाथिको सूर्योदय",
    medium: "क्यानभासमा एक्रिलिक",
    size: "९० × ६० से.मि.",
    year: "२०२६",
    available: "उपलब्ध",
    sold: "बिक्री भइसकेको",
    addToCart: "कार्टमा थप्नुहोस्",
    enquire: "यस कलाकृतिको बारेमा सोध्नुहोस्",
    story:
      "पानीमा उज्यालो पुग्नुअघिको घडीमा पूर्वी किनारबाट बनाइएको चित्र, जति बेला अन्नपूर्ण हिमशृङ्खला उज्यालो भइसकेको हुन्छ तर ताल भने अझै रातलाई समाइरहेको हुन्छ। त्यति बेलासम्म माझीहरू निस्किसकेका हुन्छन्, र तिनका डुङ्गाहरूले नै शान्त सतहमा एक मात्र रेखा कोर्छन्।",
  },
} satisfies Record<Locale, Record<string, string>>;

function Scale({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const sizes = [
    ["text-5xl", "5xl / 64px"],
    ["text-4xl", "4xl / 48px"],
    ["text-3xl", "3xl / 36px"],
    ["text-2xl", "2xl / 28px"],
    ["text-xl", "xl / 22px"],
  ] as const;

  return (
    <div className="space-y-4">
      {sizes.map(([cls, label]) => (
        <div key={cls} className="border-b border-line pb-3">
          <div className="text-xs text-ink-faint font-body mb-1">{label}</div>
          <h2 className={`${cls} text-ink`}>{t.title}</h2>
        </div>
      ))}
    </div>
  );
}

function ArtworkCard({ locale }: { locale: Locale }) {
  const t = copy[locale];
  return (
    <article className="border border-line bg-paper">
      {/* Fixed-ratio placeholder standing in for the artwork image. */}
      <div className="aspect-[3/2] bg-paper-deep" aria-hidden="true" />
      <div className="p-5">
        <p className="text-xs uppercase tracking-wider text-ink-faint mb-2 font-body">
          {t.theme}
        </p>
        <h3 className="text-2xl text-ink mb-1">{t.title}</h3>
        <p className="text-sm text-ink-muted font-body">
          {t.artist} · {t.year}
        </p>
        <p className="text-sm text-ink-muted font-body mt-1">
          {t.medium} · {t.size}
        </p>

        <div className="mt-4 flex items-center gap-3">
          <span className="text-xs font-medium text-available border border-available px-2 py-1 font-body">
            {t.available}
          </span>
          <span className="text-xs font-medium text-sold border border-line px-2 py-1 font-body">
            {t.sold}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button className="bg-ink text-paper px-5 py-2.5 text-sm font-body hover:bg-deep transition-colors">
            {t.addToCart}
          </button>
          <button className="border border-line-strong text-ink px-5 py-2.5 text-sm font-body hover:border-ink transition-colors">
            {t.enquire}
          </button>
        </div>
      </div>
    </article>
  );
}

function Column({ locale }: { locale: Locale }) {
  const t = copy[locale];
  return (
    // The lang attribute is what drives the :lang(ne) rules in globals.css.
    <section lang={locale} className="space-y-10">
      <header className="border-b-2 border-accent pb-2">
        <p className="font-body text-sm text-ink-faint" lang="en">
          {t.dir}
        </p>
      </header>

      <Scale locale={locale} />

      <div>
        <p className="text-xs text-ink-faint font-body mb-2" lang="en">
          Body copy — story behind the artwork
        </p>
        <p className="text-base text-ink-muted max-w-prose">{t.story}</p>
      </div>

      <div>
        <p className="text-xs text-ink-faint font-body mb-2" lang="en">
          Artwork card — identical markup, both scripts
        </p>
        <ArtworkCard locale={locale} />
      </div>

      {/* Narrow container: the usual place Devanagari clips or overflows. */}
      <div>
        <p className="text-xs text-ink-faint font-body mb-2" lang="en">
          Constrained width — overflow and line-break check
        </p>
        <div className="w-44 border border-danger p-3">
          <h3 className="text-xl text-ink">{t.title}</h3>
          <p className="text-sm text-ink-muted mt-1">{t.enquire}</p>
        </div>
      </div>
    </section>
  );
}

export default async function TypeTestPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <div className="mb-12 border-b border-line pb-6">
        <h1 className="text-4xl text-ink mb-2">Bilingual type specimen</h1>
        <p className="font-body text-ink-muted max-w-prose">
          The same components rendered in Latin and Devanagari. Compare the two
          columns: if a heading clips, a card grows unevenly, or the boxed
          sample below overflows its red border, the component needs fixing
          before it ships — not after.
        </p>
        <p className="font-body text-sm text-ink-faint mt-3 max-w-prose">
          Nepali strings here are placeholders for layout testing only and have
          not yet been reviewed by a Nepali speaker.
        </p>
      </div>

      <div className="grid gap-12 md:grid-cols-2">
        <Column locale="en" />
        <Column locale="ne" />
      </div>
    </div>
  );
}
