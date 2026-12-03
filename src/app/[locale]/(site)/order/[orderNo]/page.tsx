import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { getCustomerOrder } from "@/lib/orders/queries";
import { normaliseOrderNo } from "@/lib/orders/order-number";
import { ReceiptUpload } from "@/components/checkout/receipt-upload";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("confirmedTitle"),
    robots: { index: false, follow: false },
  };
}

/** Per request, never cached: it is one person's order. */
export const instant = false;

type Props = {
  params: Promise<{ locale: string; orderNo: string }>;
  searchParams: Promise<{ t?: string }>;
};

function npr(value: number, locale: Locale): string {
  return `Rs ${value.toLocaleString(locale === "ne" ? "ne-NP" : "en-IN")}`;
}

export default async function OrderPage({ params, searchParams }: Props) {
  const { locale, orderNo } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const { t: token } = await searchParams;
  const order = await getCustomerOrder(normaliseOrderNo(orderNo), token);

  // Unknown order and somebody else's order are indistinguishable from here,
  // deliberately — see getCustomerOrder.
  if (!order) notFound();

  const t = await getTranslations("checkout");
  const l = locale as Locale;
  const paidOnDelivery = order.paymentMethod === "CASH_ON_DELIVERY";

  // Only bank transfers need proof, and only until the gallery has
  // confirmed one.
  const awaitingProof =
    !paidOnDelivery &&
    order.payment !== null &&
    order.payment.status !== "CONFIRMED";

  const dateFormat = new Intl.DateTimeFormat(l === "ne" ? "ne-NP" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-4xl text-ink mb-2">{t("confirmedTitle")}</h1>
      <p className="text-ink-muted mb-10">{t("confirmedLead")}</p>

      <dl className="border border-line divide-y divide-line mb-10">
        <Row label={t("orderNumber")} value={order.orderNo} mono />
        <Row label={t("email")} value={order.email} />
        <Row label={t("statusLabel")} value={t(`status.${order.status}`)} />
        <Row label={t("placedOn")} value={dateFormat.format(order.placedAt)} />
        {order.courier && <Row label={t("courier")} value={order.courier} />}
        {order.trackingNo && (
          <Row label={t("trackingNo")} value={order.trackingNo} mono />
        )}
      </dl>

      <p className="text-sm text-ink-faint mb-10">{t("keepThis")}</p>

      <section className="mb-10">
        <h2 className="text-xl text-ink mb-4">{t("sectionSummary")}</h2>
        <ul className="border-t border-line">
          {order.items.map((item, i) => (
            <li
              key={`${item.titleEn}-${i}`}
              className="flex justify-between gap-4 border-b border-line py-3 text-sm"
            >
              <span className="text-ink">
                {(l === "ne" && item.titleNe) || item.titleEn}
              </span>
              <span className="text-ink tabular-nums">
                {npr(item.unitPriceNpr, l)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-2 text-sm">
          <Line label={t("subtotal")} value={npr(order.subtotalNpr, l)} />
          <Line
            label={t("shipping")}
            value={
              order.shippingNpr === 0
                ? t("shippingFree")
                : npr(order.shippingNpr, l)
            }
          />
          <div className="flex justify-between border-t border-line pt-3 text-ink">
            <span>{t("total")}</span>
            <span className="tabular-nums">{npr(order.totalNpr, l)}</span>
          </div>
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-xl text-ink mb-4">{t("sectionAddress")}</h2>
        <address className="not-italic text-sm text-ink-muted leading-relaxed">
          {order.address.fullName}
          <br />
          {order.address.line1}
          {order.address.line2 && (
            <>
              <br />
              {order.address.line2}
            </>
          )}
          <br />
          {[order.address.municipality, order.address.district]
            .filter(Boolean)
            .join(", ")}
          <br />
          {order.address.phone}
        </address>
      </section>

      <section className="border-l-2 border-accent bg-paper p-5 mb-10">
        <h2 className="text-ink mb-2">
          {paidOnDelivery ? t("codTitle") : t("bankDetailsTitle")}
        </h2>
        <p className="text-sm text-ink-muted">
          {paidOnDelivery ? t("codBody") : t("bankDetailsBody")}
        </p>

        {awaitingProof && (
          <div className="mt-5 border-t border-line pt-5">
            <ReceiptUpload
              orderNo={order.orderNo}
              trackingToken={token}
              alreadyUploaded={Boolean(order.payment?.receiptKey)}
            />
          </div>
        )}
      </section>

      <Link href="/track" className="text-sm text-ink underline underline-offset-4">
        {t("trackLink")}
      </Link>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-xs uppercase tracking-wider text-ink-faint self-center">
        {label}
      </dt>
      <dd className={`text-ink text-right ${mono ? "tabular-nums" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-muted">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
