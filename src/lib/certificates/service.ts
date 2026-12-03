import "server-only";
import { connectDb, Artwork, Certificate, Order } from "@/lib/db";
import {
  generateVerificationCode,
  isValidVerificationCode,
  normaliseVerificationCode,
} from "./codes";

export {
  CERTIFICATE_PATTERN,
  generateVerificationCode,
  isValidVerificationCode,
  normaliseVerificationCode,
} from "./codes";

/**
 * Certificates of authenticity (proposal section 12).
 *
 * The artwork page promises one with every piece, so until now the site
 * was making a claim it could not keep. A certificate is issued when a
 * sale completes, and anyone holding the physical card can check it at
 * /verify/<code> — including a future owner the gallery has never met,
 * which is the point. A certificate nobody can check is decoration.
 *
 * What the public verification page shows is deliberately narrow: the
 * work, the artist, and whether the certificate is live. Never the buyer.
 * The person checking is often NOT the person who bought it — a resale, an
 * inheritance, a valuation — and the gallery has no business disclosing
 * its customer to them.
 */

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}

/**
 * Issues one certificate per artwork in an order.
 *
 * Idempotent by artwork: a piece already certified is skipped rather than
 * certified twice. Two certificates for one painting is exactly the
 * confusion the scheme exists to prevent, and this runs from a status
 * transition that an administrator could repeat.
 */
export async function issueCertificatesForOrder(
  orderId: string,
): Promise<{ issued: number; skipped: number }> {
  await connectDb();

  const order = await Order.findById(orderId).select("items").lean();
  if (!order) return { issued: 0, skipped: 0 };

  let issued = 0;
  let skipped = 0;

  for (const item of order.items) {
    if (!item.artwork) continue;

    const existing = await Certificate.findOne({
      artwork: item.artwork,
      revokedAt: null,
    })
      .select("_id")
      .lean();

    if (existing) {
      skipped += 1;
      continue;
    }

    // Retry on the vanishingly unlikely code collision, the same way
    // order numbers do.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await Certificate.create({
          verificationCode: generateVerificationCode(),
          artwork: item.artwork,
          order: orderId,
        });
        issued += 1;
        break;
      } catch (error) {
        if (!isDuplicateKey(error) || attempt === 2) throw error;
      }
    }
  }

  return { issued, skipped };
}

export type CertificateRecord = {
  code: string;
  issuedAt: Date;
  revokedAt: Date | null;
  artwork: {
    titleEn: string;
    titleNe: string | null;
    slugEn: string;
    slugNe: string;
    mediumEn: string | null;
    mediumNe: string | null;
    widthCm: number | null;
    heightCm: number | null;
    year: number | null;
    artistNameEn: string;
    artistNameNe: string | null;
  } | null;
};

/**
 * Looks up a certificate for the public verification page.
 *
 * A revoked certificate is RETURNED, not hidden. Someone holding a card
 * for a revoked certificate most needs to be told that it is revoked —
 * showing them "not found" would read as a typo and send them away none
 * the wiser.
 */
export async function findCertificate(
  rawCode: string,
): Promise<CertificateRecord | null> {
  const code = normaliseVerificationCode(rawCode);
  if (!isValidVerificationCode(code)) return null;

  await connectDb();

  const certificate = await Certificate.findOne({ verificationCode: code }).lean();
  if (!certificate) return null;

  const artwork = await Artwork.findById(certificate.artwork)
    .select("titleEn titleNe slugEn slugNe mediumEn mediumNe widthCm heightCm year artist")
    .populate("artist", "nameEn nameNe")
    .lean();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a = artwork as any;

  return {
    code: certificate.verificationCode,
    issuedAt: new Date(certificate.issuedAt),
    revokedAt: certificate.revokedAt ? new Date(certificate.revokedAt) : null,
    artwork: a
      ? {
          titleEn: a.titleEn,
          titleNe: a.titleNe ?? null,
          slugEn: a.slugEn,
          slugNe: a.slugNe,
          mediumEn: a.mediumEn ?? null,
          mediumNe: a.mediumNe ?? null,
          widthCm: a.widthCm ?? null,
          heightCm: a.heightCm ?? null,
          year: a.year ?? null,
          artistNameEn: a.artist?.nameEn ?? "",
          artistNameNe: a.artist?.nameNe ?? null,
        }
      : null,
  };
}

/** Everything issued, for the admin list. */
export async function listCertificates() {
  await connectDb();

  const rows = await Certificate.find()
    .sort({ issuedAt: -1 })
    .populate("artwork", "titleEn slugEn")
    .limit(500)
    .lean();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (rows as any[]).map((c) => ({
    id: String(c._id),
    code: c.verificationCode,
    issuedAt: new Date(c.issuedAt),
    revokedAt: c.revokedAt ? new Date(c.revokedAt) : null,
    artworkTitle: c.artwork?.titleEn ?? "(artwork removed)",
    artworkSlug: c.artwork?.slugEn ?? null,
  }));
}
