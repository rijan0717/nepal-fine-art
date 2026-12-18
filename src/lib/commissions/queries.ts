import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb, CommissionWork } from "@/lib/db";
import {
  COMMISSION_KINDS,
  DEFAULT_COMMISSION_KIND,
  parseCommissionKind,
  type CommissionKind,
} from "./kinds";

/**
 * Reads for the custom-work pages.
 *
 * Its own cache tag rather than the catalogue's: a commission is published
 * and edited on its own schedule, and sharing `artworks` would mean every
 * artwork save invalidating this and every commission save invalidating the
 * gallery.
 *
 * Like the catalogue, documents come back `.lean()` and ids are stringified
 * here, so nothing Mongoose-shaped can reach a client component.
 */

export const COMMISSIONS_TAG = "commissions";

const PUBLIC_WHERE = { deletedAt: null, publishedAt: { $ne: null } } as const;

export type CommissionImage = {
  /** The embedded document's own id — what the admin's remove action
   *  addresses. Harmless on the public pages, which ignore it. */
  id: string;
  url: string;
  thumbUrl: string | null;
  blurDataUrl: string | null;
  width: number | null;
  height: number | null;
  focalX: number;
  focalY: number;
  altEn: string | null;
  altNe: string | null;
  inSitu: boolean;
};

export type CommissionListItem = {
  id: string;
  kind: CommissionKind;
  slugEn: string;
  slugNe: string;
  titleEn: string;
  titleNe: string | null;
  summaryEn: string | null;
  summaryNe: string | null;
  mediumEn: string | null;
  mediumNe: string | null;
  widthCm: number | null;
  heightCm: number | null;
  year: number | null;
  weeksTaken: number | null;
  clientCreditEn: string | null;
  clientCreditNe: string | null;
  images: CommissionImage[];
};

export type CommissionDetail = CommissionListItem & {
  briefEn: string | null;
  briefNe: string | null;
  processEn: string | null;
  processNe: string | null;
  seoTitleEn: string | null;
  seoTitleNe: string | null;
  seoDescEn: string | null;
  seoDescNe: string | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

function toImage(img: any): CommissionImage {
  return {
    id: String(img._id),
    url: img.url,
    thumbUrl: img.thumbUrl ?? null,
    blurDataUrl: img.blurDataUrl ?? null,
    width: img.width ?? null,
    height: img.height ?? null,
    focalX: typeof img.focalX === "number" ? img.focalX : 0.5,
    focalY: typeof img.focalY === "number" ? img.focalY : 0.5,
    altEn: img.altEn ?? null,
    altNe: img.altNe ?? null,
    inSitu: Boolean(img.inSitu),
  };
}

function toListItem(doc: any): CommissionListItem {
  return {
    id: String(doc._id),
    // Records written before this field existed come back undefined, and a
    // filter chip cannot show a kind that is not one of the six.
    kind: parseCommissionKind(doc.kind) ?? DEFAULT_COMMISSION_KIND,
    slugEn: doc.slugEn,
    slugNe: doc.slugNe,
    titleEn: doc.titleEn,
    titleNe: doc.titleNe ?? null,
    summaryEn: doc.summaryEn ?? null,
    summaryNe: doc.summaryNe ?? null,
    mediumEn: doc.mediumEn ?? null,
    mediumNe: doc.mediumNe ?? null,
    widthCm: doc.widthCm ?? null,
    heightCm: doc.heightCm ?? null,
    year: doc.year ?? null,
    weeksTaken: doc.weeksTaken ?? null,
    clientCreditEn: doc.clientCreditEn ?? null,
    clientCreditNe: doc.clientCreditNe ?? null,
    // Studio shots first, the in-situ photograph last: the work itself is
    // what a visitor came to see, and the wall shot is the proof.
    images: (doc.images ?? [])
      .slice()
      .sort((a: any, b: any) =>
        a.inSitu === b.inSitu
          ? (a.position ?? 0) - (b.position ?? 0)
          : a.inSitu
            ? 1
            : -1,
      )
      .map(toImage),
  };
}

export async function listCommissionWorks(
  take = 24,
  kind: CommissionKind | null = null,
): Promise<CommissionListItem[]> {
  "use cache";
  cacheTag(COMMISSIONS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await CommissionWork.find(
    kind ? { ...PUBLIC_WHERE, kind } : PUBLIC_WHERE,
  )
    .sort({ position: 1, publishedAt: -1 })
    .limit(take)
    .lean();

  return docs.map(toListItem);
}

/**
 * The kinds the portfolio actually holds, with how many of each.
 *
 * Only these are offered as filters. A chip that leads to an empty page is
 * a dead end, and on a portfolio it is worse than that: it advertises that
 * the artist paints murals and then shows none.
 */
export async function listCommissionKinds(): Promise<
  { kind: CommissionKind; count: number }[]
> {
  "use cache";
  cacheTag(COMMISSIONS_TAG);
  cacheLife("hours");

  await connectDb();
  const rows: any[] = await CommissionWork.aggregate([
    { $match: PUBLIC_WHERE },
    { $group: { _id: "$kind", count: { $sum: 1 } } },
  ]);

  const counts = new Map<CommissionKind, number>();
  for (const row of rows) {
    const kind = parseCommissionKind(row._id) ?? DEFAULT_COMMISSION_KIND;
    counts.set(kind, (counts.get(kind) ?? 0) + row.count);
  }

  // In the taxonomy's own order, not the aggregation's: a filter row that
  // reshuffles itself as the portfolio grows is one nobody learns.
  return COMMISSION_KINDS.filter((kind) => counts.has(kind)).map((kind) => ({
    kind,
    count: counts.get(kind) ?? 0,
  }));
}

export async function getCommissionWorkBySlug(
  slug: string,
): Promise<CommissionDetail | null> {
  "use cache";
  cacheTag(COMMISSIONS_TAG);
  cacheLife("hours");

  await connectDb();
  const doc: any = await CommissionWork.findOne({
    ...PUBLIC_WHERE,
    $or: [{ slugEn: slug }, { slugNe: slug }],
  }).lean();

  if (!doc) return null;

  return {
    ...toListItem(doc),
    briefEn: doc.briefEn ?? null,
    briefNe: doc.briefNe ?? null,
    processEn: doc.processEn ?? null,
    processNe: doc.processNe ?? null,
    seoTitleEn: doc.seoTitleEn ?? null,
    seoTitleNe: doc.seoTitleNe ?? null,
    seoDescEn: doc.seoDescEn ?? null,
    seoDescNe: doc.seoDescNe ?? null,
  };
}

/** Both locales' slugs, for `generateStaticParams` and the sitemap. */
export async function listCommissionSlugs() {
  "use cache";
  cacheTag(COMMISSIONS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await CommissionWork.find(PUBLIC_WHERE)
    .select("slugEn slugNe updatedAt")
    .lean();

  return docs.map((doc: any) => ({
    slugEn: doc.slugEn,
    slugNe: doc.slugNe,
    updatedAt: new Date(doc.updatedAt),
  }));
}

/** Everything, including drafts. Admin only — callers check the role. */
export async function listCommissionWorksForAdmin() {
  await connectDb();
  const docs = await CommissionWork.find({ deletedAt: null })
    .sort({ position: 1, updatedAt: -1 })
    .lean();

  return docs.map((doc: any) => ({
    ...toListItem(doc),
    published: Boolean(doc.publishedAt),
    updatedAt: new Date(doc.updatedAt),
  }));
}

export async function getCommissionWorkForAdmin(id: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  await connectDb();
  const doc: any = await CommissionWork.findById(id).lean();
  if (!doc) return null;

  return {
    ...toListItem(doc),
    briefEn: doc.briefEn ?? null,
    briefNe: doc.briefNe ?? null,
    processEn: doc.processEn ?? null,
    processNe: doc.processNe ?? null,
    published: Boolean(doc.publishedAt),
    position: doc.position ?? 0,
  };
}
