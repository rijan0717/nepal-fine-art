import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { requireAccount } from "@/lib/auth/guards";
import { listMyOrders } from "@/lib/account/queries";
import { formatNpr } from "@/lib/content/localise";

export const metadata = { title: "Your orders" };

/**
 * This customer's orders.
 *
 * Guest orders placed with the same email are not here — see the note on
 * `listMyOrders` — so the page says where to find them rather than leaving
 * someone to conclude their order was lost.
 */
export default async function AccountOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const session = await requireAccount("orders");
  const orders = await listMyOrders(session.id);

  const l = locale as Locale;
  const t = await getTranslations("account");
  const checkout = await getTranslations("checkout");

  if (orders.length === 0) {
    return (
      <div className="border border-line bg-paper px-6 py-20 text-center">
        <p className="text-ink-muted mb-7">{t("ordersEmpty")}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/artworks"
            className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors"
          >
            {t("ordersEmptyCta")}
          </Link>
          <Link
            href="/track"
            className="border border-line px-6 py-3 text-sm text-ink hover:border-ink transition-colors"
          >
            {t("guestOrdersNote")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <h2 className="text-3xl text-ink mb-6">{t("ordersTitle")}</h2>

      <ul className="border-t border-line">
        {orders.map((order) => {
          const title =
            l === "ne" && order.titleNe ? order.titleNe : order.titleEn;
          return (
            <li
              key={order.orderNo}
              className="border-b border-line py-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2"
            >
              <div className="min-w-0">
                <p className="text-ink">
                  <span lang="en" className="tabular-nums">
                    {order.orderNo}
                  </span>
                  <span className="text-ink-faint"> · </span>
                  <span className="text-ink-muted">
                    {checkout(`status.${order.status}`)}
                  </span>
                </p>
                <p className="text-sm text-ink-muted truncate">
                  {title}
                  {order.itemCount > 1 && (
                    <span className="text-ink-faint">
                      {" "}
                      +{order.itemCount - 1}
                    </span>
                  )}
                </p>
                <p className="text-xs text-ink-faint">
                  {t("orderPlaced")}{" "}
                  <time dateTime={order.placedAt.toISOString()}>
                    {order.placedAt.toLocaleDateString(
                      l === "ne" ? "ne-NP" : "en-GB",
                      { day: "numeric", month: "long", year: "numeric" },
                    )}
                  </time>
                </p>
              </div>

              <div className="flex items-baseline gap-6">
                <span className="text-ink tabular-nums">
                  {formatNpr(order.totalNpr, l)}
                </span>
                {/* No tracking token needed: the order belongs to this
                    account, and ownership is the other way in. */}
                <Link
                  href={{
                    pathname: "/order/[orderNo]",
                    params: { orderNo: order.orderNo },
                  }}
                  className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
                >
                  {t("viewOrder")}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-xs text-ink-faint">
        {t("guestOrdersNote")}{" "}
        <Link
          href="/track"
          className="underline underline-offset-4 hover:text-ink transition-colors"
        >
          /track
        </Link>
      </p>
    </>
  );
}

export const instant = false;
