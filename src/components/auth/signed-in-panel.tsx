import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { logoutAction } from "@/lib/auth/actions";
import { hasRole } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/session";

/**
 * What the sign-in page shows to somebody who is already signed in.
 *
 * It used to redirect them to the home page. That is defensible — there is
 * nothing to do on a sign-in form you have already completed — but it reads
 * as the link being broken: you click "Sign in", the page flashes, and you
 * are somewhere else with no explanation. Worse, it is a dead end for the
 * one thing that visitor actually wants, which is usually to sign in as
 * somebody else.
 *
 * So: say who is signed in, offer the two things they can do about it, and
 * leave. Staff get the admin as well as their account, because an
 * administrator typing /login is nearly always trying to reach the admin.
 */
export async function SignedInPanel({ user }: { user: SessionUser }) {
  const t = await getTranslations("auth");
  const staff = hasRole(user, "TRANSLATOR");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl text-ink mb-2">{t("alreadyTitle")}</h1>
        <p className="text-sm text-ink-muted">
          {t("alreadyLead", { name: user.name, email: user.email })}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {staff && (
          <Link
            href="/admin"
            className="bg-ink text-paper px-6 py-3 text-sm text-center hover:bg-deep transition-colors"
          >
            {t("goToDashboard")}
          </Link>
        )}

        <Link
          href="/account"
          className={
            staff
              ? "border border-line px-6 py-3 text-sm text-center text-ink hover:border-ink transition-colors"
              : "bg-ink text-paper px-6 py-3 text-sm text-center hover:bg-deep transition-colors"
          }
        >
          {t("goToAccount")}
        </Link>

        {/* A form, not a link: signing out changes state and must not be
            reachable by a prefetch or a crawler following a GET. */}
        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full border border-line px-6 py-3 text-sm text-ink-muted hover:text-ink hover:border-ink transition-colors"
          >
            {t("signOutAndSwitch")}
          </button>
        </form>
      </div>

      <p className="text-xs text-ink-faint">{t("switchHint")}</p>
    </div>
  );
}
