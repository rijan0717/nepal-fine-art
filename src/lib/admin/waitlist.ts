import "server-only";
import { connectDb, Waitlist } from "@/lib/db";

/**
 * The waitlist, which nothing was reading.
 *
 * `joinWaitlistAction` has been writing these since the enquiry forms
 * went in: somebody looks at a sold painting, asks to be told when a
 * comparable one is finished, and leaves an email address. No admin
 * screen read the collection, so the list has been accumulating where
 * nobody could see it.
 *
 * For a gallery where every original sells exactly once, this is not a
 * mailing list — it is the demand signal for what to paint next, and
 * the first people to contact when a piece in that theme is done.
 *
 * Uncached, like every other admin list: someone who marks an entry
 * contacted and sees the old list will mark it again.
 */

export type WaitlistEntry = {
  id: string;
  email: string;
  locale: string;
  /** Null when they asked about a theme rather than one piece. */
  artwork: { id: string; title: string; status: string } | null;
  theme: { id: string; name: string } | null;
  maxPriceNpr: number | null;
  /** Null until somebody has been in touch. */
  notifiedAt: string | null;
  createdAt: string;
  /** True when they have an account, which makes them easier to reach. */
  hasAccount: boolean;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function listWaitlist(
  filter: "waiting" | "notified" = "waiting",
): Promise<WaitlistEntry[]> {
  await connectDb();

  const docs = await Waitlist.find(
    filter === "waiting" ? { notifiedAt: null } : { notifiedAt: { $ne: null } },
  )
    .populate("artwork", "titleEn status")
    .populate("theme", "nameEn")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    email: doc.email,
    locale: doc.locale ?? "en",
    artwork: doc.artwork
      ? {
          id: String(doc.artwork._id),
          title: doc.artwork.titleEn ?? "",
          status: doc.artwork.status ?? "",
        }
      : null,
    theme: doc.theme
      ? { id: String(doc.theme._id), name: doc.theme.nameEn ?? "" }
      : null,
    maxPriceNpr: doc.maxPriceNpr ?? null,
    notifiedAt: doc.notifiedAt ? new Date(doc.notifiedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
    hasAccount: Boolean(doc.user),
  }));
}

/** How many are still waiting, for the sidebar badge. */
export async function waitingCount(): Promise<number> {
  await connectDb();
  return Waitlist.countDocuments({ notifiedAt: null });
}

/**
 * What people are waiting FOR, most wanted first.
 *
 * The point of the screen. Twelve people on the list for one theme is
 * a commission brief; twelve people spread across twelve themes is
 * not, and a flat list of email addresses does not tell them apart.
 */
export async function waitlistDemand(): Promise<
  { label: string; kind: "artwork" | "theme"; count: number }[]
> {
  await connectDb();

  const [byArtwork, byTheme] = await Promise.all([
    Waitlist.aggregate([
      { $match: { notifiedAt: null, artwork: { $ne: null } } },
      { $group: { _id: "$artwork", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "artworks",
          localField: "_id",
          foreignField: "_id",
          as: "doc",
        },
      },
    ]),
    Waitlist.aggregate([
      { $match: { notifiedAt: null, theme: { $ne: null } } },
      { $group: { _id: "$theme", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "themes",
          localField: "_id",
          foreignField: "_id",
          as: "doc",
        },
      },
    ]),
  ]);

  return [
    ...byArtwork.map((r: any) => ({
      label: r.doc?.[0]?.titleEn ?? "(deleted artwork)",
      kind: "artwork" as const,
      count: r.count,
    })),
    ...byTheme.map((r: any) => ({
      label: r.doc?.[0]?.nameEn ?? "(deleted theme)",
      kind: "theme" as const,
      count: r.count,
    })),
  ].sort((a, b) => b.count - a.count);
}
