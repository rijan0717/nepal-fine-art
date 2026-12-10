import "server-only";
import { connectDb, Artwork, Order, Session, User } from "@/lib/db";
import { PUBLIC_WHERE, type ArtworkListItem } from "@/lib/artworks/queries";
import type { BadgeTone } from "@/lib/badges/tones";
import type { OrderStatus, PaymentStatus } from "@/lib/orders/types";

/**
 * One customer's view of their own account.
 *
 * Nothing here is cached. Every query is scoped to one signed-in user, and a
 * cached read of personal data is the mistake that serves one customer's
 * orders to another — the rest of this file's shape follows from that.
 *
 * Every function takes the user id from the session and filters on it in the
 * QUERY rather than fetching and then checking. A filter applied after the
 * read is one refactor away from being dropped.
 */

export type AccountProfile = {
  id: string;
  name: string;
  email: string;
  preferredLocale: "en" | "ne";
  marketingConsent: boolean;
  /** False for an account created through Google, which has no password at
   *  all — the page offers "set a password" rather than "change" it. */
  hasPassword: boolean;
  googleLinked: boolean;
  emailVerified: boolean;
  memberSince: Date;
  /** Sessions still live, so "sign out everywhere" can say what it will do. */
  activeSessions: number;
};

export type AccountAddress = {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  municipality: string | null;
  district: string | null;
  /** Province CODE, as the checkout stores it (P1 … P7). */
  province: string | null;
  postalCode: string | null;
  isDefault: boolean;
};

export type AccountOrder = {
  orderNo: string;
  placedAt: Date;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalNpr: number;
  itemCount: number;
  /** Enough to recognise the order without opening it. */
  titleEn: string;
  titleNe: string | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function getProfile(userId: string): Promise<AccountProfile | null> {
  await connectDb();

  const [user, activeSessions] = await Promise.all([
    User.findOne({ _id: userId, deletedAt: null }).lean(),
    Session.countDocuments({
      user: userId,
      revokedAt: null,
      replacedBy: null,
      $expr: { $gt: ["$expiresAt", "$$NOW"] },
    }),
  ]);

  if (!user) return null;

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    preferredLocale: (user.preferredLocale as "en" | "ne") ?? "en",
    marketingConsent: Boolean(user.marketingConsent),
    hasPassword: Boolean(user.passwordHash),
    googleLinked: Boolean(user.googleId),
    emailVerified: Boolean(user.emailVerifiedAt),
    memberSince: new Date((user as any).createdAt ?? Date.now()),
    activeSessions,
  };
}

export async function listAddresses(userId: string): Promise<AccountAddress[]> {
  await connectDb();

  const user = await User.findOne({ _id: userId, deletedAt: null })
    .select("addresses")
    .lean();
  if (!user) return [];

  return (user.addresses ?? []).map((a: any) => ({
    id: String(a._id),
    fullName: a.fullName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 ?? null,
    municipality: a.municipality ?? null,
    district: a.district ?? null,
    province: a.province ?? null,
    postalCode: a.postalCode ?? null,
    isDefault: Boolean(a.isDefault),
  }));
}

/**
 * This customer's orders, newest first.
 *
 * Orders placed as a guest with the same email address are NOT included.
 * Matching on an email would mean anyone who registers an address that once
 * typed into a guest checkout inherits that stranger's order history, and
 * the address is not proof of anything until it has been verified. Guest
 * orders remain reachable the way they always were: the order number and the
 * email, through the tracking page.
 */
export async function listMyOrders(userId: string): Promise<AccountOrder[]> {
  await connectDb();

  const orders = await Order.find({ user: userId })
    .select("orderNo placedAt status paymentStatus totalNpr items")
    .sort({ placedAt: -1 })
    .limit(100)
    .lean();

  return orders.map((order: any) => ({
    orderNo: order.orderNo,
    placedAt: new Date(order.placedAt),
    status: order.status as OrderStatus,
    paymentStatus: order.paymentStatus as PaymentStatus,
    totalNpr: order.totalNpr,
    itemCount: order.items?.length ?? 0,
    titleEn: order.items?.[0]?.titleEn ?? "",
    titleNe: order.items?.[0]?.titleNe ?? null,
  }));
}

/**
 * The wishlist, as gallery cards.
 *
 * Only published work is returned. A piece can be archived or unpublished
 * after it was saved, and a card linking to a 404 is a worse answer than a
 * shorter list; the count of what was dropped is returned so the page can
 * say so rather than leaving the visitor to wonder.
 */
export async function listWishlist(userId: string): Promise<{
  items: ArtworkListItem[];
  unavailable: number;
}> {
  await connectDb();

  const user = await User.findOne({ _id: userId, deletedAt: null })
    .select("wishlist")
    .lean();

  const ids = (user?.wishlist ?? []).map(String);
  if (ids.length === 0) return { items: [], unavailable: 0 };

  const docs = await Artwork.find({ ...PUBLIC_WHERE, _id: { $in: ids } })
    .select(
      "slugEn slugNe titleEn titleNe summaryEn summaryNe status physicalLocation type orientation priceNpr compareAtNpr mediumEn mediumNe widthCm heightCm year sizeBand images themes badges",
    )
    .populate("themes", "nameEn nameNe slugEn slugNe")
    .populate({ path: "badges", match: { published: { $ne: false } }, select: "nameEn nameNe tone position", options: { sort: { position: 1 } } })
    .lean();

  // Ordered by when they were saved — the wishlist array's own order, most
  // recent first — rather than by whatever order Mongo returned them in.
  const byId = new Map(docs.map((d: any) => [String(d._id), d]));
  const ordered = ids
    .map((id) => byId.get(id))
    .filter((d): d is any => Boolean(d))
    .reverse();

  return {
    items: ordered.map((doc: any) => ({
      id: String(doc._id),
      slugEn: doc.slugEn,
      slugNe: doc.slugNe,
      titleEn: doc.titleEn,
      titleNe: doc.titleNe ?? null,
      summaryEn: doc.summaryEn ?? null,
      summaryNe: doc.summaryNe ?? null,
      status: doc.status,
      physicalLocation: doc.physicalLocation ?? null,
      type: doc.type,
      priceNpr: doc.priceNpr ?? null,
      compareAtNpr: doc.compareAtNpr ?? null,
      badges: (doc.badges ?? [])
        .filter((b: any) => b && typeof b === "object" && "nameEn" in b)
        .map((b: any) => ({
          id: String(b._id),
          nameEn: b.nameEn,
          nameNe: b.nameNe ?? null,
          tone: (b.tone ?? "accent") as BadgeTone,
        })),
      mediumEn: doc.mediumEn ?? null,
      mediumNe: doc.mediumNe ?? null,
      widthCm: doc.widthCm ?? null,
      heightCm: doc.heightCm ?? null,
      year: doc.year ?? null,
      sizeBand: doc.sizeBand ?? null,
      orientation: doc.orientation ?? "AUTO",
      images: (doc.images ?? []).map((img: any) => ({
        url: img.url,
        altEn: img.altEn ?? null,
        altNe: img.altNe ?? null,
        blurDataUrl: img.blurDataUrl ?? null,
        width: img.width ?? null,
        height: img.height ?? null,
        focalX: typeof img.focalX === "number" ? img.focalX : 0.5,
        focalY: typeof img.focalY === "number" ? img.focalY : 0.5,
      })),
      themes: (doc.themes ?? []).map((t: any) => ({
        nameEn: t.nameEn,
        nameNe: t.nameNe ?? null,
        slugEn: t.slugEn,
        slugNe: t.slugNe,
      })),
    })),
    unavailable: ids.length - ordered.length,
  };
}

/** Whether one artwork is on this user's wishlist. Used by the save button,
 *  which renders per request on the artwork page. */
export async function isWishlisted(
  userId: string,
  artworkId: string,
): Promise<boolean> {
  await connectDb();
  const hit = await User.findOne({ _id: userId, wishlist: artworkId })
    .select("_id")
    .lean();
  return Boolean(hit);
}
