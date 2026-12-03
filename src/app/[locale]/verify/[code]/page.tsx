import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { findCertificate } from "@/lib/certificates/service";

type Props = { params: Promise<{ locale: string; code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "verify" });
  return {
    title: t("title"),
    // A certificate page is for the person holding the card, not for an
    // index. Crawling these would also publish which codes exist.
    robots: { index: false, follow: false },
  };
}

/**
 * Checks one certificate.
 *
 * Three outcomes, and all three are shown plainly: valid, withdrawn, or
 * no such code. A withdrawn certificate is deliberately NOT hidden —
 * somebody holding that card most needs to be told it was withdrawn, and
 * "not found" would read to them as a typo.
 *
 * The owner is never shown. The person checking is often not the buyer —
 * a resale, an inheritance, a valuation — and the gallery has no business
 * disclosing its customer to them.
 */
export default async function VerifyCertificatePage({ params }: Props) {
  // Looking a certificate up touches the database and reads the clock, so
  // there is nothing here to prerender. Saying so explicitly keeps the
  // prerender pass from flagging the unstable read inside the query.
  await connection();

  const { locale, code } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("verify");
  const l = locale as Locale;
  const ne = l === "ne";

  const certificate = await findCertificate(code);

  const dates = new Intl.DateTimeFormat(ne ? "ne-NP" : "en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  if (!certificate) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-3xl text-ink mb-3">{t("notFoundTitle")}</h1>
        <p className="text-ink-muted mb-8">{t("notFoundLead")}</p>
        <Link href="/verify" className="text-sm text-ink underline underline-offset-4">
          {t("title")}
        </Link>
      </div>
    );
  }

  const withdrawn = certificate.revokedAt !== null;
  const work = certificate.artwork;

  const title = work ? ((ne && work.titleNe) || work.titleEn) : null;
  const artist = work
    ? (ne && work.artistNameNe) || work.artistNameEn
    : null;
  const medium = work ? (ne && work.mediumNe) || work.mediumEn : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div
        className={`border-l-2 p-5 mb-10 ${
          withdrawn ? "border-danger bg-paper" : "border-available bg-paper"
        }`}
      >
        <h1 className={`text-2xl mb-2 ${withdrawn ? "text-danger" : "text-ink"}`}>
          {withdrawn ? t("revokedTitle") : t("validTitle")}
        </h1>
        <p className="text-sm text-ink-muted">
          {withdrawn ? t("revokedLead") : t("validLead")}
        </p>
      </div>

      <dl className="border border-line divide-y divide-line">
        <Row label={t("codeLabel")} value={certificate.code} mono />
        {title && <Row label={t("work")} value={title} />}
        {artist && <Row label={t("artist")} value={artist} />}
        {medium && <Row label={t("medium")} value={medium} />}
        {work?.widthCm && work?.heightCm && (
          <Row
            label={t("dimensions")}
            value={`${work.widthCm} × ${work.heightCm} cm`}
          />
        )}
        {work?.year && <Row label={t("year")} value={String(work.year)} />}
        <Row label={t("issuedOn")} value={dates.format(certificate.issuedAt)} />
        {certificate.revokedAt && (
          <Row
            label={t("withdrawnOn")}
            value={dates.format(certificate.revokedAt)}
          />
        )}
      </dl>

      <p className="mt-6 text-xs text-ink-faint">{t("privacyNote")}</p>

      {work && !withdrawn && (
        <p className="mt-8">
          <Link
            href={{
              pathname: "/artworks/[slug]",
              params: { slug: ne ? work.slugNe : work.slugEn },
            }}
            className="text-sm text-ink underline underline-offset-4"
          >
            {t("viewWork")}
          </Link>
        </p>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-xs uppercase tracking-wider text-ink-faint self-center">
        {label}
      </dt>
      <dd className={`text-ink text-right ${mono ? "font-mono text-sm" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

/** One certificate, looked up per request. */
export const instant = false;
