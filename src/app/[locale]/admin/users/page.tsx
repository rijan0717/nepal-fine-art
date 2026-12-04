import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { listUsers } from "@/lib/admin/users";
import { ROLES } from "@/lib/db/models/people";
import type { Role } from "@/lib/auth/session";

export const metadata = { title: "Users", robots: { index: false } };

const PHONE_SOURCE: Record<string, string> = {
  address: "saved address",
  order: "last order",
  enquiry: "an enquiry",
};

/**
 * Accounts, with the contact details attached to them.
 *
 * ADMIN only. This is the most personal screen in the application and the
 * role check is the whole access control for it — there is no view of this
 * for an editor or a translator, deliberately.
 *
 * A phone number here is DERIVED, not held against the account: see the note
 * on lib/admin/users.ts. The column says where each one came from, because
 * "the number on their last order" and "their number" are different claims
 * and only one of them is true.
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  await requireRole("ADMIN");

  const { q, role } = await searchParams;
  const roleFilter = (ROLES as readonly string[]).includes(role ?? "")
    ? (role as Role)
    : undefined;

  const users = await listUsers({ query: q, role: roleFilter });

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">Users</h1>
      <p className="text-sm text-ink-muted mb-6">
        {users.length} shown. Phone numbers are taken from a saved address or
        a past order — the gallery does not hold a verified number per
        account.
      </p>

      {/* A GET form, so a search is a URL someone can keep or share with a
          colleague rather than a state that disappears on reload. */}
      <form className="flex flex-wrap gap-3 mb-8">
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Name, email or phone"
          aria-label="Search users"
          className="border border-line bg-paper px-3 py-2 text-sm text-ink w-64"
        />
        <select
          name="role"
          defaultValue={roleFilter ?? ""}
          aria-label="Filter by role"
          className="border border-line bg-paper px-3 py-2 text-sm text-ink"
        >
          <option value="">Every role</option>
          {ROLES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="bg-ink text-paper px-5 py-2 text-sm hover:bg-deep transition-colors"
        >
          Search
        </button>
        {(q || roleFilter) && (
          <Link
            href="/admin/users"
            className="px-3 py-2 text-sm text-ink-muted hover:text-ink transition-colors"
          >
            Clear
          </Link>
        )}
      </form>

      {users.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">No account matches that.</p>
        </div>
      ) : (
        <div className="border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="px-4 py-3 font-medium text-ink-muted">Name</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Email</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Phone</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Role</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Orders</th>
                <th className="px-4 py-3 font-medium text-ink-muted">Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="border-b border-line last:border-0 align-top"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="text-ink hover:underline underline-offset-4"
                    >
                      {user.name}
                    </Link>
                    {user.deletedAt && (
                      <span className="ml-2 text-xs text-danger">closed</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-ink-muted">
                    <a
                      href={`mailto:${user.email}`}
                      className="hover:text-ink transition-colors"
                    >
                      {user.email}
                    </a>
                    <span className="block text-xs text-ink-faint">
                      {user.emailVerified ? "verified" : "unverified"}
                      {user.googleLinked && " · Google"}
                      {!user.hasPassword && " · no password"}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {user.phone ? (
                      <>
                        <a
                          href={`tel:${user.phone.replace(/\s+/g, "")}`}
                          className="hover:text-ink transition-colors"
                        >
                          {user.phone}
                        </a>
                        <span className="block text-xs text-ink-faint">
                          from {PHONE_SOURCE[user.phoneSource ?? ""] ?? "—"}
                        </span>
                      </>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-ink-muted">{user.role}</td>

                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {user.orderCount}
                  </td>

                  <td className="px-4 py-3 text-ink-muted tabular-nums">
                    {user.createdAt.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export const instant = false;
