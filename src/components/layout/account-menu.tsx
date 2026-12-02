import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { logoutAction } from "@/lib/auth/actions";
import { peekSessionUser } from "@/lib/auth/session";

/**
 * The signed-in / signed-out corner of the header.
 *
 * A Server Component so the signed-in state is correct on first paint rather
 * than flashing "Sign in" and then correcting itself. It reads a cookie, so
 * the header around it must keep this inside a Suspense boundary — otherwise
 * the whole layout opts out of partial prerendering and every page becomes
 * dynamic, which the SEO strategy depends on not happening.
 *
 * `peekSessionUser` rather than `getCurrentUser`: the latter falls back to
 * rotating the refresh token, and writing a cookie during a render throws.
 */
export async function AccountMenu() {
  const t = await getTranslations("auth");
  const user = await peekSessionUser();

  if (!user) {
    return (
      <div className="flex items-center gap-3">
        <Link
          href="/login"
          className="text-sm text-ink-muted hover:text-ink transition-colors"
        >
          {t("signIn")}
        </Link>
        <Link
          href="/register"
          className="bg-ink text-paper px-3.5 py-1.5 text-sm hover:bg-deep transition-colors"
        >
          {t("createAccount")}
        </Link>
      </div>
    );
  }

  // First name only. The header is tight, and a full name pushes the nav
  // around unpredictably once it is long.
  const firstName = user.name.split(" ")[0] || t("account");

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/account"
        className="text-sm text-ink-muted hover:text-ink transition-colors"
      >
        {firstName}
      </Link>
      {/* A form, not a link: signing out changes state and must not be
          reachable by a prefetch or a crawler following a GET. */}
      <form action={logoutAction}>
        <button
          type="submit"
          className="text-sm text-ink-faint hover:text-ink transition-colors"
        >
          {t("signOut")}
        </button>
      </form>
    </div>
  );
}

/** Placeholder of roughly the right width, so the header does not jump when
 *  the real state streams in. */
export function AccountMenuFallback() {
  return <div className="h-7 w-32" aria-hidden="true" />;
}
