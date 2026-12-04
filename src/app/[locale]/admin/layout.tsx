import Link from "next/link";
import { connectDb, Inquiry, Order, Payment } from "@/lib/db";
import {
  countNeedingTranslation,
  countNewSuggestions,
} from "@/lib/translations/queries";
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
  ] = await Promise.all([
    Order.countDocuments({ status: "PLACED" }),
    Payment.countDocuments({ status: "AWAITING_VERIFICATION" }),
    Inquiry.countDocuments({ status: "NEW" }),
    countNeedingTranslation(),
    countNewSuggestions(),
  ]);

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
            <span className="text-xs text-ink-faint">
              {user.name} · {user.role}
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
          }}
        />

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
