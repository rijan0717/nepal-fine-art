import "server-only";
import { connectDb, Inquiry, Order, User } from "@/lib/db";
import type { Role } from "@/lib/auth/session";

/**
 * The people behind the orders, for the admin.
 *
 * ON PHONE NUMBERS. A user record has no phone field, and that is not an
 * oversight to patch here: a phone number is attached to a DELIVERY, not to
 * a person, because the number that matters is the one the courier should
 * ring for that parcel. So the number shown against someone is derived, in
 * this order — their default saved address, their most recent order, then
 * any enquiry they sent. Where it came from is returned alongside it, so the
 * screen can say "from their last order" rather than implying the gallery
 * holds a verified number for them.
 *
 * ON PRIVACY. This is the most personal screen in the application: names,
 * addresses, phone numbers and order history in one table. It is ADMIN only
 * — the guard is in every caller — and it deliberately offers no export.
 */

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  googleLinked: boolean;
  hasPassword: boolean;
  phone: string | null;
  phoneSource: "address" | "order" | "enquiry" | null;
  addressCount: number;
  orderCount: number;
  lastOrderAt: Date | null;
  createdAt: Date;
  deletedAt: Date | null;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Escapes a search term before it reaches a regular expression. Without
 *  this, a "(" typed into the box throws and a "." matches everything. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listUsers({
  query,
  role,
  id,
  skip = 0,
  take = 100,
  sort = "createdAt",
  dir = "desc",
}: {
  query?: string;
  role?: Role;
  /** One user, by id. The detail page reuses this so the derived phone is
   *  worked out in exactly one place rather than twice, differently. */
  id?: string;
  skip?: number;
  take?: number;
  sort?: string;
  dir?: "asc" | "desc";
} = {}): Promise<AdminUserRow[]> {
  await connectDb();

  const where: Record<string, any> = {};
  if (role) where.role = role;
  if (id) where._id = id;

  if (query?.trim()) {
    const needle = new RegExp(escapeRegex(query.trim()), "i");
    // Name, email and any saved phone — the three things someone would
    // have in front of them when they come looking for an account.
    where.$or = [
      { name: needle },
      { email: needle },
      { "addresses.phone": needle },
    ];
  }

  const users = await User.find(where)
    .select(
      "name email role emailVerifiedAt googleId passwordHash addresses createdAt deletedAt",
    )
    // `_id` as a tiebreak, so two accounts created in the same second
    // do not swap places between page one and page two.
    .sort({ [sort]: dir === "asc" ? 1 : -1, _id: -1 })
    .skip(skip)
    .limit(take)
    .lean();

  const ids = users.map((u: any) => u._id);

  // Orders and enquiries in two grouped queries rather than per user: a
  // hundred rows would otherwise be two hundred round trips.
  const [orderStats, enquiryPhones] = await Promise.all([
    Order.aggregate<{ _id: unknown; n: number; last: Date; phone: string | null }>([
      { $match: { user: { $in: ids } } },
      { $sort: { placedAt: -1 } },
      {
        $group: {
          _id: "$user",
          n: { $sum: 1 },
          last: { $first: "$placedAt" },
          phone: { $first: "$shippingAddress.phone" },
        },
      },
    ]),
    Inquiry.aggregate<{ _id: string; phone: string | null }>([
      {
        $match: {
          email: { $in: users.map((u: any) => u.email) },
          phone: { $nin: [null, ""] },
        },
      },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$email", phone: { $first: "$phone" } } },
    ]),
  ]);

  const byUser = new Map(orderStats.map((row) => [String(row._id), row]));
  const byEmail = new Map(enquiryPhones.map((row) => [row._id, row.phone]));

  return users.map((user: any) => {
    const addresses: any[] = user.addresses ?? [];
    const defaultAddress =
      addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
    const orders = byUser.get(String(user._id));

    let phone: string | null = null;
    let phoneSource: AdminUserRow["phoneSource"] = null;

    if (defaultAddress?.phone) {
      phone = defaultAddress.phone;
      phoneSource = "address";
    } else if (orders?.phone) {
      phone = orders.phone;
      phoneSource = "order";
    } else if (byEmail.get(user.email)) {
      phone = byEmail.get(user.email) ?? null;
      phoneSource = "enquiry";
    }

    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as Role,
      emailVerified: Boolean(user.emailVerifiedAt),
      googleLinked: Boolean(user.googleId),
      hasPassword: Boolean(user.passwordHash),
      phone,
      phoneSource,
      addressCount: addresses.length,
      orderCount: orders?.n ?? 0,
      lastOrderAt: orders?.last ? new Date(orders.last) : null,
      createdAt: new Date(user.createdAt),
      deletedAt: user.deletedAt ? new Date(user.deletedAt) : null,
    };
  });
}

export type AdminUserDetail = AdminUserRow & {
  marketingConsent: boolean;
  preferredLocale: string;
  addresses: {
    id: string;
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    municipality: string | null;
    district: string | null;
    province: string | null;
    isDefault: boolean;
  }[];
  orders: {
    id: string;
    orderNo: string;
    status: string;
    totalNpr: number;
    phone: string | null;
    placedAt: Date;
  }[];
  enquiries: {
    id: string;
    type: string;
    status: string;
    phone: string | null;
    createdAt: Date;
  }[];
};

export async function getUserDetail(
  id: string,
): Promise<AdminUserDetail | null> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;

  await connectDb();

  const user: any = await User.findById(id).lean();
  if (!user) return null;

  const [summary] = await listUsers({ id, take: 1 });
  if (!summary) return null;

  const [orders, enquiries] = await Promise.all([
    Order.find({ user: id })
      .select("orderNo status totalNpr placedAt shippingAddress.phone")
      .sort({ placedAt: -1 })
      .limit(50)
      .lean(),
    Inquiry.find({ email: user.email })
      .select("type status phone createdAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  return {
    ...summary,
    marketingConsent: Boolean(user.marketingConsent),
    preferredLocale: user.preferredLocale ?? "en",
    addresses: (user.addresses ?? []).map((a: any) => ({
      id: String(a._id),
      fullName: a.fullName,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2 ?? null,
      municipality: a.municipality ?? null,
      district: a.district ?? null,
      province: a.province ?? null,
      isDefault: Boolean(a.isDefault),
    })),
    orders: (orders as any[]).map((o) => ({
      id: String(o._id),
      orderNo: o.orderNo,
      status: o.status,
      totalNpr: o.totalNpr,
      phone: o.shippingAddress?.phone ?? null,
      placedAt: new Date(o.placedAt),
    })),
    enquiries: (enquiries as any[]).map((e) => ({
      id: String(e._id),
      type: e.type,
      status: e.status,
      phone: e.phone ?? null,
      createdAt: new Date(e.createdAt),
    })),
  };
}

export async function countUsers(
  filter: { query?: string; role?: Role } = {},
): Promise<number> {
  await connectDb();

  const where: Record<string, any> = {};
  if (filter.role) where.role = filter.role;
  if (filter.query?.trim()) {
    const needle = new RegExp(escapeRegex(filter.query.trim()), "i");
    where.$or = [
      { name: needle },
      { email: needle },
      { "addresses.phone": needle },
    ];
  }

  return User.countDocuments(where);
}
