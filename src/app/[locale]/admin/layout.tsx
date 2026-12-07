import Link from "next/link";
import { connectDb, Inquiry, Order, Payment } from "@/lib/db";
import {
  countNeedingTranslation,
  countNewSuggestions,
} from "@/lib/translations/queries";
import { pendingReviewCount } from "@/lib/reviews/queries";
import { waitingCount } from "@/lib/admin/waitlist";
import { systemWarnings } from "@/lib/admin/system-status";
import { requireRole } from "@/lib/auth/guards";
import { SignOutButton } from "@/components/auth/sign-out-button";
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
    stillWaiting,
  ] = await Promise.all([
    Order.countDocuments({ status: "PLACED" }),
    Payment.countDocuments({ status: "AWAITING_VERIFICATION" }),
    Inquiry.countDocuments({ status: "NEW" }),
    countNeedingTranslation(),
    countNewSuggestions(),
    pendingReviewCount(),
    waitingCount(),
  ]);

  // Only an administrator can act on any of these, and only an
  // administrator can open the page the dot links to.
  const warnings = user.role === "ADMIN" ? await systemWarnings() : [];
  const urgent = warnings.filter((w) => w.severity === "high");

  return (
    <div lang="en" data-admin-ui className="min-h-screen bg-white lg:flex">
      <AdminSidebar
        role={user.role}
        badges={{
          "/admin/orders": unpaidOrders + receiptsToCheck,
          "/admin/enquiries": newEnquiries,
          "/admin/translations": needingTranslation,
          "/admin/suggestions": newSuggestions,
          "/admin/reviews": pendingReviews,
          "/admin/waitlist": stillWaiting,
        }}
      />

      <div className="flex-1 min-w-0 bg-white flex flex-col">
        <header className="border-b border-line bg-white">
          <div className="px-6 lg:px-10 py-3.5 flex items-center justify-between gap-6">
            <div className="flex items-baseline gap-4">
              <Link href="/admin" className="text-sm font-semibold text-ink">
                Gallery admin
              </Link>
              <Link
                href="/"
                className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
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

              <span className="text-xs text-ink-muted">
                {user.name}
                {/* The role only when it is not the obvious one. "Gallery
                    Admin · ADMIN" said the same thing twice. */}
                {user.role !== "ADMIN" && ` · ${user.role}`}
              </span>
              {/* The same dialog the storefront uses. An editor
                  mis-clicking here loses whatever is in an unsaved
                  admin form, which is the more expensive of the two. */}
              <SignOutButton
                label="Sign out"
                className="text-xs text-ink-muted hover:text-ink underline underline-offset-4"
              />
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 bg-white px-6 lg:px-10 py-8">
          <div className="mx-auto max-w-[85rem]">{children}</div>
        </main>
      </div>
    </div>
  );
}
