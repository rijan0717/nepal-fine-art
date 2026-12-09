import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { countUsers, listUsers } from "@/lib/admin/users";
import { parseListParams } from "@/lib/admin/list-params";
import {
  ListToolbar,
  Pager,
  SortableHead,
} from "@/components/admin/list-chrome";
import {
  deleteUserAction,
  restoreUserAction,
  setUserRoleAction,
} from "@/lib/admin/user-actions";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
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
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const actor = await requireRole("ADMIN");

  const search = await searchParams;
  const { role } = search;
  const params = parseListParams(search, {
    sortKeys: ["createdAt", "name", "email", "role"],
    defaultSort: "createdAt",
  });

  const roleFilter = (ROLES as readonly string[]).includes(role ?? "")
    ? (role as Role)
    : undefined;

  const [users, total] = await Promise.all([
    listUsers({
      query: params.q,
      role: roleFilter,
      skip: params.skip,
      take: params.take,
      sort: params.sort,
      dir: params.dir,
    }),
    countUsers({ query: params.q, role: roleFilter }),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl text-ink mb-1">Users</h1>
          <p className="text-sm text-ink-muted">
            {total} total. Phone numbers are taken from a saved address or a
            past order — the gallery does not hold a verified number per
            account.
          </p>
        </div>
        <Link
          href="/admin/users/new"
          className="bg-[#1E2557] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#171d45] transition-colors"
        >
          + New user
        </Link>
      </div>

      {/* Role as links rather than a select inside the search form: the
          two shared a submission, so changing the role meant pressing
          Search, and searching silently cleared the role. */}
      <nav
        aria-label="Role"
        className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-sm"
      >
        <Link
          href="/admin/users"
          aria-current={!roleFilter ? "page" : undefined}
          className={
            !roleFilter
              ? "text-ink border-b-2 border-ink pb-1"
              : "text-ink-muted hover:text-ink transition-colors pb-1"
          }
        >
          Everyone
        </Link>
        {ROLES.map((value) => (
          <Link
            key={value}
            href={"/admin/users?role=" + value}
            aria-current={roleFilter === value ? "page" : undefined}
            className={
              roleFilter === value
                ? "text-ink border-b-2 border-ink pb-1"
                : "text-ink-muted hover:text-ink transition-colors pb-1"
            }
          >
            {value === "CUSTOMER" ? "Customers" : value}
          </Link>
        ))}
      </nav>

      <ListToolbar
        params={params}
        placeholder="Name, email or phone"
        hidden={{ role }}
        exportHref="/api/admin/export?type=customers"
      />


      {users.length === 0 ? (
        <div className="border border-line bg-paper p-10 text-center">
          <p className="text-ink-muted">No account matches that.</p>
        </div>
      ) : (
        <div className="border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <SortableHead
                  label="Name"
                  field="name"
                  params={params}
                  basePath="/admin/users"
                  search={search}
                />
                <SortableHead
                  label="Email"
                  field="email"
                  params={params}
                  basePath="/admin/users"
                  search={search}
                />
                <th className="px-4 py-3 font-medium text-ink-muted">Phone</th>
                <SortableHead
                  label="Role"
                  field="role"
                  params={params}
                  basePath="/admin/users"
                  search={search}
                />
                <th className="px-4 py-3 font-medium text-ink-muted">Orders</th>
                <SortableHead
                  label="Joined"
                  field="createdAt"
                  params={params}
                  basePath="/admin/users"
                  search={search}
                />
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
                    {user.id === actor.id && (
                      <span className="ml-2 text-xs text-ink-faint">(you)</span>
                    )}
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

                  <td className="px-4 py-3 text-ink-muted">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          user.role === "ADMIN"
                            ? "inline-block bg-[#1E2557] text-white px-2 py-0.5 text-xs font-medium tracking-wide"
                            : "text-ink-muted"
                        }
                      >
                        {user.role}
                      </span>
                      {user.role !== "ADMIN" &&
                        !user.deletedAt &&
                        user.id !== actor.id && (
                          <form
                            action={setUserRoleAction.bind(
                              null,
                              user.id,
                              "ADMIN",
                            )}
                          >
                            <button
                              type="submit"
                              className="border border-[#1E2557]/30 px-2 py-0.5 text-xs font-medium text-[#1E2557] hover:bg-[#1E2557] hover:text-white transition-colors"
                            >
                              Make admin
                            </button>
                          </form>
                        )}
                      {/* Soft: their id is on orders, reviews and
                          certificates. You cannot remove yourself, and the
                          action refuses the last administrator. */}
                      {user.id !== actor.id &&
                        (user.deletedAt ? (
                          <form action={restoreUserAction.bind(null, user.id)}>
                            <button
                              type="submit"
                              className="text-xs text-ink-muted underline underline-offset-4"
                            >
                              Restore
                            </button>
                          </form>
                        ) : (
                          <ConfirmDelete
                            action={deleteUserAction.bind(null, user.id)}
                            label="Remove"
                            question="Remove this account?"
                          />
                        ))}
                    </div>
                  </td>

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

      {users.length > 0 && (
        <Pager
          params={params}
          total={total}
          basePath="/admin/users"
          search={search}
        />
      )}
    </div>
  );
}

export const instant = false;
