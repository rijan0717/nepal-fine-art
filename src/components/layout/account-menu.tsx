import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { logoutAction } from "@/lib/auth/actions";
import { peekSessionUser } from "@/lib/auth/session";
import { AccountDisclosure } from "./account-disclosure";

/**
 * The signed-in / signed-out corner of the header.
 *
 * One quiet control rather than the three it used to be. A gallery
 * header had "Sign in", a filled "Create account" button and a cart
 * link all competing in the same corner, which put the most emphasis on
 * the page on the thing a visitor least wants to do. Buying here does
 * not require an account at all, so pressing people toward one was
 * misleading as well as loud.
 *
 * A Server Component, so the signed-in state is correct on first paint
 * rather than flashing "Sign in" and then correcting itself. It reads a
 * cookie, so the header must keep it inside a Suspense boundary —
 * otherwise the whole layout opts out of partial prerendering and every
 * page becomes dynamic, which the SEO strategy depends on not happening.
 *
 * `peekSessionUser` rather than `getCurrentUser`: the latter falls back
 * to rotating the refresh token, and writing a cookie during a render
 * throws.
 */
export async function AccountMenu() {
  const t = await getTranslations("auth");
  const account = await getTranslations("account");
  const user = await peekSessionUser();

  // First name only. The header is tight and a full name pushes the
  // navigation around unpredictably once it is long.
  const label = user ? user.name.split(" ")[0] || t("account") : t("account");

  return (
    <AccountDisclosure label={label} signedIn={Boolean(user)}>
      {user ? (
        <>
          <MenuLink href="/account">{t("account")}</MenuLink>
          {/* Signed in, "orders" means this account's own orders. The
              guest tracking page is still in the footer for the far more
              common case of an order placed without an account. */}
          <MenuLink href="/account/orders">{t("orders")}</MenuLink>
          <MenuLink href="/account/wishlist">{account("navWishlist")}</MenuLink>
          {/* A form, not a link: signing out changes state and must not
              be reachable by a prefetch or a crawler following a GET. */}
          <form action={logoutAction}>
            <button
              type="submit"
              className="block w-full text-left px-4 py-2.5 text-sm text-ink-muted hover:bg-paper-deep hover:text-ink transition-colors"
            >
              {t("signOut")}
            </button>
          </form>
        </>
      ) : (
        <>
          <MenuLink href="/login">{t("signIn")}</MenuLink>
          <MenuLink href="/register">{t("createAccount")}</MenuLink>
          <MenuLink href="/track">{t("orders")}</MenuLink>
          <p className="px-4 py-2.5 text-xs text-ink-faint border-t border-line">
            {t("guestNote")}
          </p>
        </>
      )}
    </AccountDisclosure>
  );
}

function MenuLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      // The menu's items are a fixed set of known routes, so the loose
      // typing here is contained to this one helper.
      href={href as "/account"}
      className="block px-4 py-2.5 text-sm text-ink-muted hover:bg-paper-deep hover:text-ink transition-colors"
    >
      {children}
    </Link>
  );
}

/** Placeholder of roughly the right width, so the header does not jump
 *  when the real state streams in. */
export function AccountMenuFallback() {
  return <div className="h-7 w-20" aria-hidden="true" />;
}
