import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { getUserDetail } from "@/lib/admin/users";
import { setUserRoleAction } from "@/lib/admin/user-actions";
import { ROLES } from "@/lib/db/models/people";
import { PROVINCES } from "@/lib/shipping/nepal";

export const metadata = { title: "User", robots: { index: false } };

/**
 * One account: contact details, addresses, orders and enquiries.
 *
 * The phone numbers are shown per address and per order rather than rolled
 * up into one "their number", because they genuinely can differ — a gift
 * sent to a relative carries the relative's number, and that is the number
 * the courier needs for that parcel.
 */
export default async function AdminUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireRole("ADMIN");
  const { id } = await params;

  const user = await getUserDetail(id);
  if (!user) notFound();

  const isSelf = user.id === actor.id;
  const provinceName = (code: string | null) =>
    PROVINCES.find((p) => p.code === code)?.nameEn ?? code ?? "";

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/admin/users"
          className="text-xs uppercase tracking-wider text-ink-faint hover:text-ink transition-colors"
        >
          ← Users
        </Link>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl text-ink mb-1">{user.name}</h1>
        <p className="text-sm text-ink-muted">
          <a
            href={`mailto:${user.email}`}
            className="hover:text-ink transition-colors"
          >
            {user.email}
          </a>
          {" · "}
          {user.emailVerified ? "verified" : "unverified"}
          {user.googleLinked && " · Google sign-in"}
          {!user.hasPassword && " · no password set"}
        </p>
        <p className="text-xs text-ink-faint mt-1">
          Joined{" "}
          {user.createdAt.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          {" · "}
          {user.marketingConsent ? "wants email" : "no marketing email"}
          {" · prefers "}
          {user.preferredLocale === "ne" ? "Nepali" : "English"}
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Role
          </h2>

          {isSelf ? (
            <p className="text-sm text-ink-muted">
              This is your own account. Nobody changes their own role —
              see the note in lib/admin/user-actions.ts. Ask another
              administrator.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {ROLES.map((role) => (
                <form key={role} action={setUserRoleAction.bind(null, user.id, role)}>
                  <button
                    type="submit"
                    disabled={role === user.role}
                    aria-current={role === user.role ? "true" : undefined}
                    className={`border px-4 py-2 text-sm transition-colors ${
                      role === user.role
                        ? "border-ink bg-ink text-paper"
                        : "border-line text-ink-muted hover:border-ink hover:text-ink"
                    }`}
                  >
                    {role}
                  </button>
                </form>
              ))}
            </div>
          )}

          <p className="mt-3 text-xs text-ink-faint">
            Changing a role signs that person out everywhere, because their
            current token still carries the old one.
          </p>
        </section>

        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Addresses and phone numbers
          </h2>

          {user.addresses.length === 0 ? (
            <p className="text-sm text-ink-muted">No saved address.</p>
          ) : (
            <ul className="space-y-4">
              {user.addresses.map((address) => (
                <li key={address.id} className="border border-line bg-paper p-4">
                  <p className="text-sm text-ink">
                    {address.fullName}
                    {address.isDefault && (
                      <span className="ml-2 text-xs text-accent">default</span>
                    )}
                  </p>
                  <p className="text-sm text-ink-muted tabular-nums">
                    <a
                      href={`tel:${address.phone.replace(/\s+/g, "")}`}
                      className="hover:text-ink transition-colors"
                    >
                      {address.phone}
                    </a>
                  </p>
                  <address className="mt-1 text-xs text-ink-faint not-italic">
                    {address.line1}
                    {address.line2 ? `, ${address.line2}` : ""}
                    <br />
                    {[address.municipality, address.district]
                      .filter(Boolean)
                      .join(", ")}
                    {address.province ? ` · ${provinceName(address.province)}` : ""}
                  </address>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Orders
          </h2>

          {user.orders.length === 0 ? (
            <p className="text-sm text-ink-muted">No orders.</p>
          ) : (
            <ul className="border-t border-line">
              {user.orders.map((order) => (
                <li
                  key={order.id}
                  className="border-b border-line py-3 flex items-baseline justify-between gap-4"
                >
                  <div>
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="text-ink hover:underline underline-offset-4 tabular-nums"
                    >
                      {order.orderNo}
                    </Link>
                    <span className="ml-2 text-xs text-ink-faint">
                      {order.status}
                    </span>
                    {order.phone && (
                      <span className="block text-xs text-ink-faint tabular-nums">
                        {order.phone}
                      </span>
                    )}
                  </div>
                  <span className="text-sm text-ink-muted tabular-nums">
                    NPR {order.totalNpr.toLocaleString("en-IN")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-xs uppercase tracking-[0.12em] text-ink-faint mb-3">
            Enquiries
          </h2>

          {user.enquiries.length === 0 ? (
            <p className="text-sm text-ink-muted">
              None sent from this address.
            </p>
          ) : (
            <ul className="border-t border-line">
              {user.enquiries.map((enquiry) => (
                <li
                  key={enquiry.id}
                  className="border-b border-line py-3 flex items-baseline justify-between gap-4"
                >
                  <span className="text-sm text-ink-muted">
                    {enquiry.type}
                    {enquiry.phone && (
                      <span className="block text-xs text-ink-faint tabular-nums">
                        {enquiry.phone}
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-ink-faint">
                    {enquiry.status} ·{" "}
                    {enquiry.createdAt.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export const instant = false;
