import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { CreateUserForm } from "@/components/admin/create-user-form";

export const metadata = { title: "Create user", robots: { index: false } };

/**
 * Create a new account from the admin panel, optionally assigning ADMIN role.
 *
 * ADMIN only — matching /admin/users.
 */
export default async function NewAdminUserPage() {
  await requireRole("ADMIN");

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

      <h1 className="text-3xl text-ink mb-1">Create user</h1>
      <p className="text-sm text-ink-muted mb-8">
        Add an account with a user name, email and password, and choose whether
        to grant administrator access.
      </p>

      <CreateUserForm />
    </div>
  );
}

export const instant = false;
