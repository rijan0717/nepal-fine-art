"use client";

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Field, FormError, inputClass, labelClass } from "@/components/ui/field";
import { clearCart, useCart, type CartLine } from "@/lib/cart/store";
import { beginCheckoutAction } from "@/lib/cart/actions";
import { placeOrderAction } from "@/lib/orders/actions-checkout";
import {
  codAvailable,
  COD_MAX_NPR,
  DISTRICTS,
  PROVINCES,
  quoteShipping,
  type ProvinceCode,
} from "@/lib/shipping/nepal";

/**
 * Checkout.
 *
 * The cart lives in the browser, so this is a client component — but every
 * figure it shows is recomputed on the server before the order is written.
 * `quoteShipping` is a pure function imported by both sides precisely so the
 * price quoted here and the price charged there cannot drift apart.
 *
 * The hold is taken on mount rather than on submit. A buyer who spends four
 * minutes typing an address should not reach the end and be told the piece
 * went to someone else while they typed — and the countdown makes the
 * fifteen-minute limit visible rather than a surprise.
 */

/**
 * A ticking clock that is safe to read during a prerender.
 *
 * `useState(() => Date.now())` is not: Next refuses to prerender a client
 * component that reads the current time, because the value would be frozen
 * into the static HTML at build time and then be wrong for every visitor.
 * An external store solves it properly — the server snapshot is 0, meaning
 * "no clock yet", and the real time arrives on subscription in the browser.
 */
let clock = 0;
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);

  if (!clockTimer) {
    clock = Date.now();
    clockTimer = setInterval(() => {
      clock = Date.now();
      for (const l of clockListeners) l();
    }, 1000);
  }

  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

/** Milliseconds since the epoch, or 0 before the browser has taken over. */
function useNow(): number {
  return useSyncExternalStore(
    subscribeClock,
    () => clock,
    () => 0,
  );
}

function npr(value: number, locale: string): string {
  return `NPR ${value.toLocaleString(locale === "ne" ? "ne-NP" : "en-IN")}`;
}

/**
 * The outcome of the hold, tagged with the cart it was taken for.
 *
 * Tagging matters: when a line is removed the hold must be re-taken, and the
 * state for the previous cart is stale rather than merely old. Comparing the
 * tag against the current cart derives "we are still taking the hold"
 * instead of writing it from inside the effect.
 */
type HoldState =
  | { forIds: string; kind: "held"; expiresAt: number }
  | { forIds: string; kind: "failed" };

export function CheckoutForm() {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const cart = useCart();
  const router = useRouter();

  const [holdResult, setHoldResult] = useState<HoldState | null>(null);
  const [province, setProvince] = useState<ProvinceCode | "">("");
  const [district, setDistrict] = useState("");
  const [chosenMethod, setMethod] = useState<
    "BANK_TRANSFER" | "CASH_ON_DELIVERY"
  >("BANK_TRANSFER");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const now = useNow();

  const lines: CartLine[] = cart.lines;
  const ids = lines.map((l) => l.artworkId).join(",");
  const cartId = cart.cartId;

  // Take the hold once the cart is known. Re-running when the cart changes is
  // deliberate: removing a line mid-checkout must release that line's hold,
  // and `reserveOriginal` extends an existing hold rather than fighting it.
  useEffect(() => {
    if (!ids || !cartId) return;
    let cancelled = false;

    beginCheckoutAction(cartId, ids.split(",")).then((result) => {
      if (cancelled) return;
      setHoldResult(
        result.ok
          ? { forIds: ids, kind: "held", expiresAt: Date.parse(result.expiresAt) }
          : { forIds: ids, kind: "failed" },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [ids, cartId]);

  // Anything tagged with a different cart describes a hold we no longer
  // have, so it reads as "still taking" rather than as a stale answer.
  const hold = holdResult?.forIds === ids ? holdResult : null;

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + Number(l.priceNpr ?? 0), 0),
    [lines],
  );

  const shipping = district
    ? quoteShipping(district, lines.length, subtotal)
    : null;
  const total = subtotal + (shipping?.amountNpr ?? 0);
  const codOk = district ? codAvailable(district, total) : false;

  /**
   * The method actually in force.
   *
   * Derived rather than corrected: choosing cash on delivery and then
   * changing the district to one that cannot take it falls back to bank
   * transfer on the next render, with no effect writing state back and no
   * moment in between where the form holds an illegal combination.
   */
  const method: "BANK_TRANSFER" | "CASH_ON_DELIVERY" =
    chosenMethod === "CASH_ON_DELIVERY" && !codOk ? "BANK_TRANSFER" : chosenMethod;

  // Null until the browser's clock is running, so a server render never
  // decides the hold has lapsed.
  const secondsLeft =
    hold?.kind === "held" && now > 0
      ? Math.max(0, Math.floor((hold.expiresAt - now) / 1000))
      : null;

  if (lines.length === 0) {
    return <p className="text-ink-muted">{t("emptyCart")}</p>;
  }

  if (hold?.kind === "failed" || secondsLeft === 0) {
    return (
      <div role="alert" className="border-l-2 border-danger bg-paper p-5">
        <p className="text-danger mb-3">{t("holdExpired")}</p>
        <button
          type="button"
          onClick={() => router.push("/cart")}
          className="text-sm text-ink underline underline-offset-4"
        >
          {t("backToCart")}
        </button>
      </div>
    );
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await placeOrderAction({
        cartId,
        locale: locale === "ne" ? "ne" : "en",
        fullName: String(formData.get("fullName") ?? ""),
        email: String(formData.get("email") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        line1: String(formData.get("line1") ?? ""),
        line2: String(formData.get("line2") ?? "") || undefined,
        municipality: String(formData.get("municipality") ?? ""),
        district: String(formData.get("district") ?? ""),
        province: String(formData.get("province") ?? ""),
        postalCode: String(formData.get("postalCode") ?? "") || undefined,
        paymentMethod: method,
        note: String(formData.get("note") ?? "") || undefined,
        website: String(formData.get("website") ?? "") || undefined,
      });

      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        if (result.expired) setHoldResult({ forIds: ids, kind: "failed" });
        return;
      }

      // The cart has become an order. Clearing it before navigating means a
      // back button cannot resubmit lines that are now spoken for.
      clearCart();

      // The token is shown once and never stored. It travels in the URL so a
      // guest can reopen the confirmation without an account; losing it only
      // costs them the /track form, not the order.
      router.push({
        pathname: "/order/[orderNo]",
        params: { orderNo: result.orderNo },
        query: { t: result.trackingToken },
      });
    });
  }

  const districts = province ? DISTRICTS[province] : [];

  return (
    <form action={handleSubmit} className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-10">
        <FormError message={error ?? undefined} />

        {/* Honeypot, as on every other public form. */}
        <div aria-hidden="true" className="absolute left-[-9999px]">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <fieldset className="space-y-5">
          <legend className="text-xl text-ink mb-4">{t("sectionContact")}</legend>

          <Field label={t("fullName")} htmlFor="co-name" errors={fieldErrors.fullName}>
            <input
              id="co-name"
              name="fullName"
              required
              autoComplete="name"
              className={inputClass}
            />
          </Field>

          <Field
            label={t("email")}
            htmlFor="co-email"
            hint={t("emailHint")}
            errors={fieldErrors.email}
          >
            <input
              id="co-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className={inputClass}
            />
          </Field>

          <Field
            label={t("phone")}
            htmlFor="co-phone"
            hint={t("phoneHint")}
            errors={fieldErrors.phone}
          >
            <input
              id="co-phone"
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              inputMode="tel"
              className={inputClass}
            />
          </Field>
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="text-xl text-ink mb-4">{t("sectionAddress")}</legend>

          <Field label={t("line1")} htmlFor="co-line1" errors={fieldErrors.line1}>
            <input
              id="co-line1"
              name="line1"
              required
              autoComplete="address-line1"
              className={inputClass}
            />
          </Field>

          <Field label={t("line2")} htmlFor="co-line2" errors={fieldErrors.line2}>
            <input
              id="co-line2"
              name="line2"
              autoComplete="address-line2"
              className={inputClass}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="co-province">
                {t("province")}
              </label>
              <select
                id="co-province"
                name="province"
                required
                value={province}
                onChange={(e) => {
                  setProvince(e.target.value as ProvinceCode);
                  // The district list is about to change under the old
                  // selection, so clear it rather than leave a district that
                  // belongs to a different province.
                  setDistrict("");
                }}
                className={inputClass}
              >
                <option value="">{t("chooseProvince")}</option>
                {PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {locale === "ne" ? p.nameNe : p.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <Field label={t("district")} htmlFor="co-district" errors={fieldErrors.district}>
              <select
                id="co-district"
                name="district"
                required
                disabled={!province}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className={`${inputClass} disabled:opacity-50`}
              >
                <option value="">{t("chooseDistrict")}</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label={t("municipality")}
              htmlFor="co-municipality"
              errors={fieldErrors.municipality}
            >
              <input
                id="co-municipality"
                name="municipality"
                required
                autoComplete="address-level2"
                className={inputClass}
              />
            </Field>

            <Field label={t("postalCode")} htmlFor="co-postal" errors={fieldErrors.postalCode}>
              <input
                id="co-postal"
                name="postalCode"
                autoComplete="postal-code"
                inputMode="numeric"
                className={inputClass}
              />
            </Field>
          </div>

          <Field label={t("note")} htmlFor="co-note" errors={fieldErrors.note}>
            <textarea id="co-note" name="note" rows={3} className={inputClass} />
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-xl text-ink mb-4">{t("sectionPayment")}</legend>

          <PaymentOption
            checked={method === "BANK_TRANSFER"}
            onSelect={() => setMethod("BANK_TRANSFER")}
            label={t("payBankTransfer")}
            note={t("payBankTransferNote")}
          />

          <PaymentOption
            checked={method === "CASH_ON_DELIVERY"}
            onSelect={() => setMethod("CASH_ON_DELIVERY")}
            disabled={!codOk}
            label={t("payCod")}
            note={
              district && !codOk
                ? t("payCodUnavailable")
                : t("payCodNote", { max: COD_MAX_NPR.toLocaleString("en-IN") })
            }
          />

          <p className="text-xs text-ink-faint pt-2">{t("payGatewaySoon")}</p>
        </fieldset>
      </div>

      <aside className="lg:sticky lg:top-8 lg:self-start border border-line p-6 space-y-4">
        <h2 className="text-xl text-ink">{t("sectionSummary")}</h2>

        <ul className="space-y-2 border-b border-line pb-4">
          {lines.map((line) => (
            <li key={line.artworkId} className="flex justify-between gap-4 text-sm">
              <span className="text-ink-muted">
                {(locale === "ne" && line.titleNe) || line.titleEn}
              </span>
              <span className="text-ink tabular-nums whitespace-nowrap">
                {npr(Number(line.priceNpr ?? 0), locale)}
              </span>
            </li>
          ))}
        </ul>

        <Row label={t("subtotal")} value={npr(subtotal, locale)} />
        <Row
          label={t("shipping")}
          value={
            !shipping
              ? t("shippingPending")
              : shipping.free
                ? t("shippingFree")
                : npr(shipping.amountNpr, locale)
          }
        />
        {shipping && (
          <p className="text-xs text-ink-faint">
            {t("eta", { eta: locale === "ne" ? shipping.etaNe : shipping.etaEn })}
          </p>
        )}

        <div className="flex justify-between border-t border-line pt-4">
          <span className="text-ink">{t("total")}</span>
          <span className="text-ink tabular-nums">{npr(total, locale)}</span>
        </div>

        {secondsLeft !== null && (
          <p
            role="timer"
            aria-live="off"
            className="text-xs text-ink-faint tabular-nums"
          >
            {Math.floor(secondsLeft / 60)}:
            {String(secondsLeft % 60).padStart(2, "0")}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || hold?.kind !== "held" || !district}
          className="w-full rounded-lg bg-ink text-paper px-6 py-3.5 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {pending ? t("placing") : t("place")}
        </button>
      </aside>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="text-ink tabular-nums text-right">{value}</span>
    </div>
  );
}

function PaymentOption({
  checked,
  onSelect,
  label,
  note,
  disabled,
}: {
  checked: boolean;
  onSelect: () => void;
  label: string;
  note: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex gap-3 border p-4 cursor-pointer ${
        checked ? "border-accent" : "border-line"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <input
        type="radio"
        name="paymentMethod"
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="mt-1"
      />
      <span>
        <span className="block text-ink">{label}</span>
        <span className="block text-xs text-ink-faint mt-1">{note}</span>
      </span>
    </label>
  );
}
