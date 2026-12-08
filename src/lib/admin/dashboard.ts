import "server-only";
import { cacheLife } from "next/cache";
import {
  connectDb,
  Artwork,
  Category,
  Certificate,
  Inquiry,
  Order,
  Payment,
  Place,
  Theme,
  User,
} from "@/lib/db";
import { cmsDb } from "@/lib/cms/prisma";
import { outboxHealth } from "@/lib/email/outbox";

/**
 * Everything the dashboard shows, in one place.
 *
 * Written as one function rather than scattered through the page so the
 * queries can run concurrently and so the shape of the dashboard is
 * reviewable without reading JSX.
 *
 * Two deliberate choices about what is counted:
 *
 *   - **Revenue counts confirmed payments only.** A placed order is an
 *     intention; money that has actually arrived is the number a gallery
 *     can act on, and showing anything else on a dashboard invites
 *     someone to plan against it.
 *   - **"Needs attention" is the top of the page.** A dashboard that
 *     leads with totals is a vanity screen. What matters on opening it
 *     is the work that is waiting.
 */

export type DashboardData = {
  needsAttention: {
    unpaidOrders: number;
    receiptsToCheck: number;
    newEnquiries: number;
    needsNepali: number;
    draftPosts: number;
    withoutPhotograph: number;
    /** Prints whose stock has run down to two or fewer. */
    lowStockPrints: number;
  };
  catalogue: {
    total: number;
    available: number;
    reserved: number;
    sold: number;
    draft: number;
    categories: number;
    places: number;
    themes: number;
  };
  usersTotal: number;
  orders: {
    total: number;
    last30: number;
    byStatus: { status: string; count: number }[];
  };
  revenue: {
    confirmedNpr: number;
    confirmedWindowNpr: number;
    averageOrderNpr: number;
    /**
     * The window just before this one, so the figure can be shown as a
     * change rather than as a number with nothing to compare it to.
     * "NPR 185,000" tells nobody whether the month went well.
     */
    previousWindowNpr: number;
  };
  /** Confirmed payments per day, oldest first, for the sales chart. */
  salesByDay: { date: string; totalNpr: number }[];
  /**
   * The last day of the window, as YYYY-MM-DD.
   *
   * Carried in the cached payload rather than read from the clock while
   * the chart renders. The dashboard is partially prerendered, so a
   * render that asks the clock twice — once for the HTML, once for the
   * payload the browser hydrates from — can straddle midnight and
   * disagree with itself. Here the date is decided once and both halves
   * read the same answer.
   */
  windowEndDate: string;
  /** What has actually sold, by title. */
  topArtworks: { title: string; count: number; totalNpr: number }[];
  content: {
    posts: number;
    publishedPosts: number;
    pages: number;
    publishedPages: number;
  };
  certificates: { issued: number; withdrawn: number };
  email: { pending: number; abandoned: number };
  recentOrders: {
    id: string;
    orderNo: string;
    status: string;
    totalNpr: number;
    placedAt: Date;
    customer: string;
  }[];
};

/** How many days of history the dashboard may be asked for. */
export const WINDOWS = [7, 30, 90] as const;
export type Window = (typeof WINDOWS)[number];

export function isWindow(value: unknown): value is Window {
  return (WINDOWS as readonly number[]).includes(Number(value));
}

/**
 * Cached for a minute.
 *
 * This runs twenty-odd queries — counts, two aggregations over payments,
 * a group over order lines — and it is the first thing anybody sees after
 * signing in. Nothing on it is per-user, so one person's render can serve
 * the next; and a gallery's revenue figure does not need to be accurate
 * to the second, where a dashboard that takes two seconds to open does
 * need to be faster.
 *
 * Keyed by `days`, so the 7, 30 and 90-day views are cached separately
 * rather than the last one clobbering the others.
 */
export async function getDashboard(days: Window = 30): Promise<DashboardData> {
  "use cache";
  cacheLife("minutes");

  await connectDb();

  // Computed once and passed into every query, so every figure on the page
  // covers exactly the same window — and the comparison window is the one
  // immediately before it, not "the same month last year", which is a
  // different and much weaker claim.
  const msPerDay = 24 * 60 * 60 * 1000;
  const since = new Date(Date.now() - days * msPerDay);
  const previousSince = new Date(Date.now() - days * 2 * msPerDay);

  const [
    total,
    available,
    reserved,
    sold,
    draft,
    withoutPhotograph,
    needsNepali,
    newEnquiries,
    unpaidOrders,
    receiptsToCheck,
    orderTotal,
    orderLast30,
    byStatus,
    revenueAll,
    revenueWindow,
    certsIssued,
    certsWithdrawn,
    recent,
    email,
    posts,
    publishedPosts,
    pages,
    publishedPages,
    lowStockPrints,
    revenuePrevious,
    salesByDay,
    topArtworks,
    categoriesCount,
    placesCount,
    themesCount,
    usersTotal,
  ] = await Promise.all([
    Artwork.countDocuments({ deletedAt: null }),
    Artwork.countDocuments({ deletedAt: null, status: "AVAILABLE" }),
    Artwork.countDocuments({ deletedAt: null, status: "RESERVED" }),
    Artwork.countDocuments({ deletedAt: null, status: "SOLD" }),
    Artwork.countDocuments({ deletedAt: null, status: "DRAFT" }),
    Artwork.countDocuments({ deletedAt: null, "images.0": { $exists: false } }),
    Artwork.countDocuments({
      deletedAt: null,
      $or: [{ titleNe: null }, { storyNe: null }],
    }),
    Inquiry.countDocuments({ status: "NEW" }),
    Order.countDocuments({ status: "PLACED" }),
    Payment.countDocuments({ status: "AWAITING_VERIFICATION" }),
    Order.countDocuments({}),
    Order.countDocuments({ placedAt: { $gte: since } }),
    Order.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Payment.aggregate<{ _id: null; total: number; count: number }>([
      { $match: { status: "CONFIRMED" } },
      { $group: { _id: null, total: { $sum: "$amountNpr" }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate<{ _id: null; total: number }>([
      { $match: { status: "CONFIRMED", updatedAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: "$amountNpr" } } },
    ]),
    Certificate.countDocuments({ revokedAt: null }),
    Certificate.countDocuments({ revokedAt: { $ne: null } }),
    Order.find({})
      .select("orderNo status totalNpr placedAt guestEmail shippingAddress")
      .sort({ placedAt: -1 })
      .limit(6)
      .lean(),
    outboxHealth(),
    // The CMS lives in SQLite; these are the only cross-datastore reads
    // on the page and they are counts, so there is nothing to join.
    cmsDb.post.count(),
    cmsDb.post.count({ where: { status: "PUBLISHED" } }),
    cmsDb.page.count(),
    cmsDb.page.count({ where: { status: "PUBLISHED" } }),

    // Prints only: an original is one of a kind, so "low stock" on one is
    // either 1 (correct) or 0 (sold), and neither is news.
    Artwork.countDocuments({
      deletedAt: null,
      type: "PRINT",
      status: { $nin: ["DRAFT", "ARCHIVED"] },
      quantity: { $lte: 2 },
    }),

    Payment.aggregate<{ _id: null; total: number }>([
      {
        $match: {
          status: "CONFIRMED",
          updatedAt: { $gte: previousSince, $lt: since },
        },
      },
      { $group: { _id: null, total: { $sum: "$amountNpr" } } },
    ]),

    // Grouped in the database by day. Pulling the payments back and
    // bucketing them in JavaScript would work today and stop working at
    // the first busy month.
    Payment.aggregate<{ _id: string; total: number }>([
      { $match: { status: "CONFIRMED", updatedAt: { $gte: since } } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" },
          },
          total: { $sum: "$amountNpr" },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // What sells. Read off the order lines rather than the artwork
    // records, because the line keeps the title as it was at purchase.
    Order.aggregate<{ _id: string; count: number; total: number }>([
      { $match: { deletedAt: null, paymentStatus: "CONFIRMED" } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.titleEn",
          count: { $sum: "$items.quantity" },
          total: { $sum: "$items.unitPriceNpr" },
        },
      },
      { $sort: { count: -1, total: -1 } },
      { $limit: 5 },
    ]),
    Category.countDocuments({}),
    Place.countDocuments({}),
    Theme.countDocuments({}),
    User.countDocuments({ deletedAt: null }),
  ]);

  const confirmedNpr = revenueAll[0]?.total ?? 0;
  const confirmedCount = revenueAll[0]?.count ?? 0;

  return {
    needsAttention: {
      unpaidOrders,
      receiptsToCheck,
      newEnquiries,
      needsNepali,
      draftPosts: posts - publishedPosts,
      withoutPhotograph,
      lowStockPrints,
    },
    catalogue: {
      total,
      available,
      reserved,
      sold,
      draft,
      categories: categoriesCount,
      places: placesCount,
      themes: themesCount,
    },
    usersTotal,
    orders: {
      total: orderTotal,
      last30: orderLast30,
      byStatus: byStatus.map((row) => ({ status: row._id, count: row.count })),
    },
    revenue: {
      confirmedNpr,
      confirmedWindowNpr: revenueWindow[0]?.total ?? 0,
      averageOrderNpr:
        confirmedCount > 0 ? Math.round(confirmedNpr / confirmedCount) : 0,
      previousWindowNpr: revenuePrevious[0]?.total ?? 0,
    },
    salesByDay: salesByDay.map((row) => ({
      date: row._id,
      totalNpr: row.total,
    })),
    windowEndDate: new Date().toISOString().slice(0, 10),
    topArtworks: topArtworks.map((row) => ({
      title: row._id ?? "(untitled)",
      count: row.count,
      totalNpr: row.total,
    })),
    content: { posts, publishedPosts, pages, publishedPages },
    certificates: { issued: certsIssued, withdrawn: certsWithdrawn },
    email,
    recentOrders: recent.map((order) => ({
      id: String(order._id),
      orderNo: order.orderNo,
      status: order.status,
      totalNpr: order.totalNpr,
      placedAt: new Date(order.placedAt),
      customer:
        order.shippingAddress?.fullName || order.guestEmail || "(no name)",
    })),
  };
}
