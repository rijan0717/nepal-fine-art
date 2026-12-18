"use client";

import {
  useEffect,
  useRef,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  Field,
  FormError,
  SelectShell,
  fieldAria,
  inputClass,
  selectClass,
} from "@/components/ui/field";
import {
  LoadingShell,
  SkeletonForm,
  SkeletonRows,
  Spinner,
} from "@/components/ui/skeleton";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import { clearCart, priceOf, useCart, type CartLine } from "@/lib/cart/store";
import { beginCheckoutAction } from "@/lib/cart/actions";
import { placeOrderAction } from "@/lib/orders/actions-checkout";
import {
  DISTRICTS,
  PROVINCES,
  isValidNepaliPhone,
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

/** Never fires. `useHydrated` only needs the two snapshots. */
const neverChanges = () => () => {};

/**
 * The height every stand-in for the form occupies.
 *
 * One constant rather than a number per branch, because the whole point
 * is that the skeleton and the empty state are the SAME height: whichever
 * replaces the other must not move the footer. It is roughly what the
 * six-field skeleton renders to, which is tall enough to read as a page
 * and short enough not to leave a screen of nothing under one sentence.
 */
const PLACEHOLDER_HEIGHT = "min-h-[56rem]";

/**
 * False on the server and through hydration, true immediately after.
 *
 * The cart lives in the browser, so `useCart` returns an empty one until
 * hydration — which used to mean every buyer was shown "your cart is
 * empty" for the moment before their own cart arrived, and the footer
 * then dropped the height of the whole form when it did. Lighthouse
 * measured that as a 0.43 layout shift, with the footer as the element
 * that moved.
 *
 * `useSyncExternalStore` rather than a flag set in an effect, because the
 * server render and the first client render have to agree or React
 * replaces the tree instead of hydrating it.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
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

/**
 * What is already known about the buyer, from the server.
 *
 * Empty strings rather than nulls, because they go straight into
 * `defaultValue` and an undefined there turns a controlled field into an
 * uncontrolled one halfway through a render.
 */
export type CheckoutDefaults = {
  fullName: string;
  email: string;
  phone: string;
};

/**
 * Every field this form validates in the browser, and the input each one
 * belongs to. The ORDER is the reading order of the form, so "focus the
 * first thing that is wrong" means the first one down the page rather
 * than whichever the object happened to list first.
 */
const FIELD_IDS: Record<string, string> = {
  fullName: "co-name",
  email: "co-email",
  phone: "co-phone",
  line1: "co-line1",
  municipality: "co-municipality",
  province: "co-province",
  district: "co-district",
};

/**
 * The gateways the gallery does not take yet.
 *
 * Shown rather than hidden: a buyer who is looking for Khalti finds it,
 * learns it is not on yet, and stops hunting for the option they are sure
 * must be somewhere. Absent from the schema's
 * `PAYMENT_CHOICES`, so nothing here can be submitted by unsetting an
 * attribute in dev tools.
 */
const PENDING_METHODS = ["Khalti", "eSewa", "PayPal"] as const;

export function CheckoutForm({
  defaults,
}: {
  defaults?: CheckoutDefaults;
}) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const cart = useCart();
  const router = useRouter();

  const [holdResult, setHoldResult] = useState<HoldState | null>(null);
  const [province, setProvince] = useState<ProvinceCode | "">("");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  /** Closed the instant an order is on its way. See `handleSubmit`. */
  const submitting = useRef(false);

  /* An address is nine fields, and React empties an uncontrolled form
     once its action finishes — including one the server refused over a
     single line of it. See lib/forms/keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(
    formRef,
    Boolean(error ?? Object.keys(fieldErrors).length),
  );

  const now = useNow();
  const hydrated = useHydrated();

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
    // `priceOf`, not `Number`: the lines come from storage, where a
    // price can have been edited into something that is not one. See
    // the note on it in lib/cart/store.ts.
    () => lines.reduce((sum, line) => sum + priceOf(line), 0),
    [lines],
  );

  const shipping = district
    ? quoteShipping(district, lines.length, subtotal)
    : null;
  const total = subtotal + (shipping?.amountNpr ?? 0);

  // Null until the browser's clock is running, so a server render never
  // decides the hold has lapsed.
  const secondsLeft =
    hold?.kind === "held" && now > 0
      ? Math.max(0, Math.floor((hold.expiresAt - now) / 1000))
      : null;

  /*
    Until the cart is readable, hold the shape of the page that is coming.

    The same two columns as `checkout/loading.tsx`, for the same reason it
    gives: the form and the summary arrive together or the Place order
    button moves under the reader's thumb. This is the second half of that
    — loading.tsx covers the wait for the server, this covers the wait for
    the browser's own storage, and without it the page told a buyer with a
    full cart that it was empty and then grew by the height of a form.
  */
  if (!hydrated) {
    return (
      <div className={PLACEHOLDER_HEIGHT}>
        <LoadingShell label="Loading checkout…">
          <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
            <SkeletonForm fields={6} />
            <SkeletonRows count={2} height="h-40" />
          </div>
        </LoadingShell>
      </div>
    );
  }

  /*
    The empty state is held to the same height as the skeleton above it.

    Both are what stands in for the form, and if they are different
    heights then the one that follows the other moves everything below —
    which on a page this short is the entire footer. Measured before this:
    the footer sat at y=1340 while the skeleton showed and at y=470 once
    an empty cart had hydrated, an 870px jump that Lighthouse scored as a
    0.43 layout shift.
  */
  if (lines.length === 0) {
    return (
      <div
        className={`${PLACEHOLDER_HEIGHT} flex items-start justify-center pt-24`}
      >
        <p className="text-ink-muted">{t("emptyCart")}</p>
      </div>
    );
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

  /**
   * What is wrong with one field, in words.
   *
   * These rules mirror `checkoutSchema` in lib/orders/checkout.ts, which
   * remains the authority — a browser check is a courtesy, not a gate, and
   * the server still refuses anything that gets past it. What this buys is
   * that a buyer is told what is wrong BEFORE a round trip, in a sentence
   * that says what to do about it rather than the browser's own "Please
   * fill out this field", which names neither the field nor the reason.
   */
  function problemFor(name: string, raw: string): string | null {
    const value = raw.trim();

    switch (name) {
      case "fullName":
        return value.length >= 2 ? null : t("invalidFullName");
      case "email":
        // Deliberately loose. The exhaustive pattern rejects addresses that
        // are perfectly deliverable; what is worth catching here is the
        // missing @ and the missing dot, and the confirmation email is the
        // real proof either way.
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : t("invalidEmail");
      case "phone":
        if (!value) return t("invalidPhoneRequired");
        return isValidNepaliPhone(value) ? null : t("invalidPhoneFormat");
      case "line1":
        return value.length >= 3 ? null : t("invalidLine1");
      case "municipality":
        return value ? null : t("invalidMunicipality");
      case "province":
        return value ? null : t("invalidProvince");
      case "district":
        return value ? null : t("invalidDistrict");
      default:
        return null;
    }
  }

  function clearError(name: string) {
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function recheck(name: string, value: string) {
    const problem = problemFor(name, value);
    setFieldErrors((current) => {
      const next = { ...current };
      if (problem) next[name] = [problem];
      else delete next[name];
      return next;
    });
  }

  /**
   * A field left empty on the way past is not yet a mistake — someone
   * tabbing through to see the form should not be scolded for arriving.
   * Something wrong typed INTO it is, and so is a field the submit has
   * already flagged: that one is re-checked as soon as it is left, so the
   * message goes the moment it stops being true.
   */
  function handleBlur(name: string, value: string) {
    if (!value.trim() && !fieldErrors[name]) return;
    recheck(name, value);
  }

  /**
   * Everything wrong with the form, in reading order.
   *
   * Run from `onSubmit` rather than from the action below, and that is
   * not a detail: React resets an uncontrolled form once its action
   * function finishes, INCLUDING one that returned early because the
   * form was not valid. Checking inside the action therefore emptied
   * nine fields in order to complain about one of them. Stopping the
   * submission in `onSubmit` means the action never runs, so there is
   * nothing to reset and the address stays typed.
   *
   * Checked at all, rather than left to `required`, because the native
   * bubble appears on one field at a time, vanishes on the next click,
   * is unreliable with a screen reader, and says "Please fill out this
   * field" about a phone number the courier needs.
   */
  function collectProblems(formData: FormData): Record<string, string[]> {
    const problems: Record<string, string[]> = {};
    for (const name of Object.keys(FIELD_IDS)) {
      const problem = problemFor(name, String(formData.get(name) ?? ""));
      if (problem) problems[name] = [problem];
    }
    return problems;
  }

  /** Shows them, and puts the cursor in the first field that has one. */
  function reportProblems(problems: Record<string, string[]>) {
    setFieldErrors(problems);

    // No banner above the form. Each message is under the field it is
    // about — a summary at the top would say the same things a second
    // time, furthest from where they are put right. The banner stays for
    // a failure that belongs to no field, which is what `error` is for.
    const first = Object.keys(FIELD_IDS).find((name) => problems[name]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  }

  function handleSubmit(formData: FormData) {
    /*
      ONE ORDER PER PRESS, however many presses there are.

      `pending` disables the button, but it is state: it is true on the
      next render, not on the next line. A double click, an Enter held
      down, or a slow first response and an impatient second press can
      all get a second submission away in that gap — and the second one
      writes a second order for the same cart, which the gallery then
      has to notice and cancel by hand.

      A ref is the guard because it changes NOW. It is released in the
      same place the result is handled, so a rejected order can be
      corrected and sent again.
    */
    if (submitting.current) return;
    submitting.current = true;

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
        paymentMethod: "CASH_ON_DELIVERY",
        note: String(formData.get("note") ?? "") || undefined,
        website: String(formData.get("website") ?? "") || undefined,
      });

      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        if (result.expired) setHoldResult({ forIds: ids, kind: "failed" });

        // Refused, so it may be corrected and sent again. Left closed on
        // success: the order exists, and the only thing a second press
        // could do then is write another one.
        submitting.current = false;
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
    <form
      ref={formRef}
      action={handleSubmit}
      /* The browser's own validation is turned off and this form's put in
         its place: one bubble at a time, on one field, worded by the
         browser, is not an explanation. `required` stays on every input
         it was on, because that is what tells a screen reader the field
         is mandatory before anyone tries to submit. */
      noValidate
      onSubmit={(event) => {
        // Driven here, not left to React: it resets an uncontrolled form
        // once the action finishes, and that includes an order the
        // server refused. An address typed into nine fields must not be
        // the price of one message about one of them.
        event.preventDefault();

        const data = new FormData(event.currentTarget);
        const problems = collectProblems(data);

        if (Object.keys(problems).length > 0) {
          reportProblems(problems);
          return;
        }

        // Kept, in case the server refuses what the browser allowed.
        remember(data);
        handleSubmit(data);
      }}
      className="grid gap-12 lg:grid-cols-[1.4fr_1fr]"
    >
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

          {/* Prefilled from the account for anyone signed in. The fields
              stay editable: a piece is often bought to be delivered to
              someone else, and the name on the account is not necessarily
              the name the courier should ask for. */}
          <Field label={t("fullName")} htmlFor="co-name" errors={fieldErrors.fullName}>
            <input
              id="co-name"
              name="fullName"
              required
              autoComplete="name"
              defaultValue={defaults?.fullName ?? ""}
              onBlur={(e) => handleBlur("fullName", e.target.value)}
              className={inputClass}
              {...fieldAria("co-name", Boolean(fieldErrors.fullName))}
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
              defaultValue={defaults?.email ?? ""}
              onBlur={(e) => handleBlur("email", e.target.value)}
              className={inputClass}
              {...fieldAria("co-email", Boolean(fieldErrors.email), true)}
            />
          </Field>

          {/* Prefilled from a saved address, where there is one: the
              account itself never asked for a number, and this is the
              only field on the form the gallery cannot deliver without. */}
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
              defaultValue={defaults?.phone ?? ""}
              onBlur={(e) => handleBlur("phone", e.target.value)}
              className={inputClass}
              {...fieldAria("co-phone", Boolean(fieldErrors.phone), true)}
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
              onBlur={(e) => handleBlur("line1", e.target.value)}
              className={inputClass}
              {...fieldAria("co-line1", Boolean(fieldErrors.line1))}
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
            <Field
              label={t("province")}
              htmlFor="co-province"
              errors={fieldErrors.province}
            >
              <SelectShell>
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
                    // The district message goes with the district: the
                    // buyer has just been handed a new list and has not
                    // had the chance to be wrong about it yet.
                    recheck("province", e.target.value);
                    clearError("district");
                  }}
                  className={selectClass}
                  {...fieldAria("co-province", Boolean(fieldErrors.province))}
                >
                  <option value="">{t("chooseProvince")}</option>
                  {PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {locale === "ne" ? p.nameNe : p.nameEn}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </Field>

            <Field label={t("district")} htmlFor="co-district" errors={fieldErrors.district}>
              <SelectShell>
                <select
                  id="co-district"
                  name="district"
                  required
                  disabled={!province}
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    recheck("district", e.target.value);
                  }}
                  className={selectClass}
                  {...fieldAria("co-district", Boolean(fieldErrors.district))}
                >
                  <option value="">{t("chooseDistrict")}</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </SelectShell>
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
                onBlur={(e) => handleBlur("municipality", e.target.value)}
                className={inputClass}
                {...fieldAria("co-municipality", Boolean(fieldErrors.municipality))}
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

          {/*
            One method that works, and the ones a buyer will go looking for.

            The gateways are drawn as what they are — present, named, and
            not available — rather than left out. A buyer who expects
            Khalti and finds nothing assumes the page is broken or the
            gallery is; a buyer who finds it greyed out with a word about
            why has an answer and gets on with the order.

            `aria-disabled` and `tabIndex={-1}` rather than a disabled
            radio inside a group: there is nothing to choose between, so
            this is a statement, and a keyboard user should not have to
            tab through three dead options to reach the one that works.
          */}
          <ul className="space-y-3">
            <li className="border border-ink p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-ink">{t("payCod")}</span>
                <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] uppercase tracking-wider text-paper">
                  {t("payRecommended")}
                </span>
              </div>
              <p className="text-xs text-ink-faint mt-1">{t("payCodNote")}</p>
            </li>

            {PENDING_METHODS.map((method) => (
              <li
                key={method}
                /* No `aria-disabled`: a list item cannot carry it, and it
                   would be saying in markup what the words beside the
                   name already say in the page. */
                className="border border-line p-4 opacity-55"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-ink">{method}</span>
                  <span className="rounded-full border border-line px-2 py-0.5 text-[11px] uppercase tracking-wider text-ink-muted">
                    {t("payUnavailable")}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <p className="text-xs text-ink-faint">{t("payUnavailableNote")}</p>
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
                {npr(priceOf(line), locale)}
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
          /* Not disabled for a missing district any more. A button that is
             dead because of a field further up the page is the same dead
             end as the browser's own bubble: it withholds the reason.
             Pressing it now says what is missing, in the field it is
             missing from. Still disabled while the hold is being taken,
             which is about this page rather than about anything typed. */
          disabled={pending || hold?.kind !== "held"}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink text-paper px-6 py-3.5 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {/* Spinning for both waits, and they are different waits: the
              order being written, and — on arrival — the fifteen-minute
              hold being taken on the pieces. The second one used to be a
              dead button with nothing to say for itself. */}
          {(pending || hold?.kind !== "held") && <Spinner />}
          {pending
            ? t("placing")
            : hold?.kind !== "held"
              ? t("holding")
              : t("place")}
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

