import Link from "next/link";
import { connectDb, Inquiry, Order, Payment } from "@/lib/db";
import {
  countNeedingTranslation,
  countNewSuggestions,
} from "@/lib/translations/queries";
import { pendingReviewCount } from "@/lib/reviews/queries";
import { systemWarnings } from "@/lib/admin/system-status";
import { requireRole } from "@/lib/auth/guards";
import { logoutAction } from "@/lib/auth/actions";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

/**
 * The admin area is intentionally monolingual (English). It is an internal
 * tool used by a small team, and translating it would double the surface area
 * for no benefit to visitors. The CONTENT edited here is bilingual; the
 * chrome around it is not.
 *
 * Access is checked here in the layout AND again in every server action.
 * A layout guard alone is not sufficient: server actions are reachable
 * directly over HTTP and do not pass through this component.
 *
 * The sidebar carries counts for the things that wait on a person. They
 * are queried here rather than in the sidebar itself so it can stay a
 * client component for `usePathname` without pulling the database into
 * the browser bundle.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("TRANSLATOR");

  await connectDb();
  const [
    unpaidOrders,
    receiptsToCheck,
    newEnquiries,
    needingTranslation,
    newSuggestions,
    pendingReviews,
  ] = await Promise.all([
    Order.countDocuments({ status: "PLACED" }),
    Payment.countDocuments({ status: "AWAITING_VERIFICATION" }),
    Inquiry.countDocuments({ status: "NEW" }),
    countNeedingTranslation(),
    countNewSuggestions(),
    pendingReviewCount(),
  ]);

  // Only an administrator can act on any of these, and only an
  // administrator can open the page the dot links to.
  const warnings = user.role === "ADMIN" ? await systemWarnings() : [];
  const urgent = warnings.filter((w) => w.severity === "high");

  return (
    <div lang="en" className="min-h-screen bg-paper-sunk">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto max-w-[90rem] px-4 py-3 flex items-center justify-between gap-6">
          <div className="flex items-baseline gap-3">
            <Link href="/admin" className="text-sm font-medium text-ink">
              Gallery admin
            </Link>
            <Link
              href="/"
              className="text-xs text-ink-faint hover:text-ink underline underline-offset-4"
            >
              View the site
            </Link>
          </div>

          <div className="flex items-center gap-4">
            {/*
              One dot, not two banners. The warnings behind it are
              permanent until somebody changes an environment variable, so
              repeating them above the numbers every morning only taught
              people to scroll past the top of their own dashboard.
            */}
            {warnings.length > 0 && (
              <Link
                href="/admin/settings"
                className="flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    urgent.length > 0 ? "bg-danger" : "bg-line-strong"
                  }`}
                />
                {warnings.length} to check
                <span className="sr-only">
                  {" "}
                  in system status: {warnings.map((w) => w.label).join(", ")}
                </span>
              </Link>
            )}

            <span className="text-xs text-ink-faint">
              {user.name}
              {/* The role only when it is not the obvious one. "Gallery
                  Admin · ADMIN" said the same thing twice. */}
              {user.role !== "ADMIN" && ` · ${user.role}`}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      {/*
        Sidebar beside the content on a wide screen, stacked above it on a
        narrow one. No hamburger: this is a handful of links used by a few
        people, and hiding them behind a toggle would cost a tap every
        time to save space nobody needed.
      */}
      <div className="mx-auto max-w-[90rem] px-4 py-8 grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <AdminSidebar
          role={user.role}
          badges={{
            "/admin/orders": unpaidOrders + receiptsToCheck,
            "/admin/enquiries": newEnquiries,
            "/admin/translations": needingTranslation,
            "/admin/suggestions": newSuggestions,
            "/admin/reviews": pendingReviews,
          }}
        />

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
