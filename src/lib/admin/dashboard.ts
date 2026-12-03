import "server-only";
import {
  connectDb,
  Artwork,
  Certificate,
  Inquiry,
  Order,
  Payment,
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
  };
  catalogue: {
    total: number;
    available: number;
    reserved: number;
    sold: number;
    draft: number;
  };
  orders: {
    total: number;
    last30: number;
    byStatus: { status: string; count: number }[];
  };
  revenue: {
    confirmedNpr: number;
    confirmedLast30Npr: number;
    averageOrderNpr: number;
  };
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

export async function getDashboard(): Promise<DashboardData> {
  await connectDb();

  // Thirty days back. Computed once and passed into the queries, so every
  // figure on the page covers exactly the same window.
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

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
    revenue30,
    certsIssued,
    certsWithdrawn,
    recent,
    email,
    posts,
    publishedPosts,
    pages,
    publishedPages,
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
    },
    catalogue: { total, available, reserved, sold, draft },
    orders: {
      total: orderTotal,
      last30: orderLast30,
      byStatus: byStatus.map((row) => ({ status: row._id, count: row.count })),
    },
    revenue: {
      confirmedNpr,
      confirmedLast30Npr: revenue30[0]?.total ?? 0,
      averageOrderNpr:
        confirmedCount > 0 ? Math.round(confirmedNpr / confirmedCount) : 0,
    },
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
