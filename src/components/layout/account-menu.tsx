import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { currentLocale } from "@/i18n/server";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { peekSessionUser } from "@/lib/auth/session";
import { listMyOrders } from "@/lib/account/queries";
import { formatNpr } from "@/lib/content/localise";
import { AccountDisclosure } from "./account-disclosure";

/**
 * The signed-in / signed-out corner of the header.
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

  if (!user) {
    return (
      <AccountDisclosure label={t("account")} signedIn={false}>
        <MenuLink href="/login">{t("signIn")}</MenuLink>
        <MenuLink href="/register">{t("createAccount")}</MenuLink>
        <p className="px-4 py-2.5 text-xs text-ink-faint border-t border-line">
          {t("guestNote")}
        </p>
      </AccountDisclosure>
    );
  }

  const [locale, checkout, orders] = await Promise.all([
    currentLocale(),
    getTranslations("checkout"),
    listMyOrders(user.id).catch(() => []),
  ]);

  // Full name in the panel heading when available so the visitor sees their
  // account details immediately on opening the profile menu.
  const label = user.name.trim() || t("account");
  const recentOrders = orders.slice(0, 3);

  return (
    <AccountDisclosure label={label} subtitle={user.email} signedIn>
      <div className="py-1">
        <MenuLink href="/account">{t("account")}</MenuLink>
        <MenuLink href="/account/orders">
          {orders.length > 0
            ? `${account("navOrders")} (${orders.length})`
            : account("navOrders")}
        </MenuLink>
        <MenuLink href="/account/addresses">{account("navAddresses")}</MenuLink>
        <MenuLink href="/account/wishlist">{account("navWishlist")}</MenuLink>
      </div>

      <div className="border-t border-line px-4 py-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink mb-2">
          {account("ordersTitle")}
        </p>
        {recentOrders.length === 0 ? (
          <p className="text-xs text-ink-muted">{account("ordersEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {recentOrders.map((order) => {
              const itemTitle =
                locale === "ne" && order.titleNe
                  ? order.titleNe
                  : order.titleEn;
              return (
                <li key={order.orderNo}>
                  <Link
                    href={{
                      pathname: "/order/[orderNo]",
                      params: { orderNo: order.orderNo },
                    }}
                    className="block border border-line px-2.5 py-2 hover:border-ink transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span lang="en" className="font-bold text-ink tabular-nums">
                        {order.orderNo}
                      </span>
                      <span className="text-ink tabular-nums">
                        {formatNpr(order.totalNpr, locale)}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted truncate mt-0.5">
                      {itemTitle}
                      {order.itemCount > 1 ? ` +${order.itemCount - 1}` : ""}
                    </p>
                    <p className="text-[11px] text-ink-faint mt-0.5">
                      {checkout(`status.${order.status}`)}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Asks first. Still a form posting to the server action
          underneath — see components/auth/sign-out-button.tsx — because
          signing out changes state and must not be reachable by a
          prefetch or a crawler following a GET. */}
      <div className="border-t border-line">
        <SignOutButton
          label={t("signOut")}
          locale={locale}
          className="block w-full text-left px-4 py-2.5 text-sm font-bold text-ink-muted hover:bg-paper-deep hover:text-ink transition-colors"
        />
      </div>
    </AccountDisclosure>
  );
}

function MenuLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      // The menu's items are a fixed set of known routes, so the loose
      // typing here is contained to this one helper.
      href={href as "/account"}
      className="block px-4 py-2 text-sm font-bold text-ink-muted hover:bg-paper-deep hover:text-ink transition-colors"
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
