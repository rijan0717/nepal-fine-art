"use client";

import { useActionState, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  joinWaitlistAction,
  submitInquiryAction,
  type InquiryState,
} from "@/lib/inquiries/actions";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import {
  email,
  minLength,
  phoneNumber,
  positiveAmount,
  required,
  useFieldErrors,
} from "@/lib/forms/validation";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { Tap } from "@/components/animations";

/**
 * The call-to-action block on an artwork page.
 *
 * Which actions appear depends on the state of the piece:
 *   available with a price  -> add to cart, enquire
 *   available, no price     -> enquire, make an offer
 *   sold                    -> commission something similar, notify me
 *
 * A sold piece keeps its ranking and its traffic, so the sold state offers
 * the most, not the least (proposal section 5.1).
 */
export function ArtworkActions({
  artworkId,
  isSold,
  canBuy,
  isPriceOnRequest,
  slug,
  titleEn,
  titleNe,
  priceNpr,
  imageUrl,
}: {
  artworkId: string;
  isSold: boolean;
  canBuy: boolean;
  isPriceOnRequest: boolean;
  slug: string;
  titleEn: string;
  titleNe: string | null;
  priceNpr: string | null;
  imageUrl: string | null;
}) {
  const t = useTranslations("artwork");
  const [panel, setPanel] = useState<null | "enquire" | "offer" | "notify">(
    null,
  );

  const toggle = (next: typeof panel) =>
    setPanel((current) => (current === next ? null : next));

  return (
    <div className="space-y-3">
      {canBuy && (
        <AddToCartButton
          artworkId={artworkId}
          slug={slug}
          titleEn={titleEn}
          titleNe={titleNe}
          priceNpr={priceNpr}
          imageUrl={imageUrl}
        />
      )}

      {isSold ? (
        <>
          <Tap hover={1} tap={0.97} className="block w-full">
            <a
              href="#commission"
              className="block w-full rounded-lg border border-ink text-ink px-6 py-3.5 text-sm text-center hover:bg-ink hover:text-paper transition-colors"
            >
              {t("commissionSimilar")}
            </a>
          </Tap>
          <Tap hover={1} tap={0.97} className="block w-full">
            <button
              type="button"
              onClick={() => toggle("notify")}
              aria-expanded={panel === "notify"}
              className="w-full rounded-lg border border-line-strong text-ink-muted px-6 py-3.5 text-sm hover:border-ink hover:text-ink transition-colors"
            >
              {t("notifyMe")}
            </button>
          </Tap>
        </>
      ) : (
        <>
          <Tap hover={1} tap={0.97} className="block w-full">
            <button
              type="button"
              onClick={() => toggle("enquire")}
              aria-expanded={panel === "enquire"}
              className="w-full rounded-lg border border-line-strong text-ink px-6 py-3.5 text-sm hover:border-ink transition-colors"
            >
              {t("enquire")}
            </button>
          </Tap>

          {isPriceOnRequest && (
            <Tap hover={1} tap={0.97} className="block w-full">
              <button
                type="button"
                onClick={() => toggle("offer")}
                aria-expanded={panel === "offer"}
                className="w-full rounded-lg border border-line text-ink-muted px-6 py-3.5 text-sm hover:border-ink hover:text-ink transition-colors"
              >
                {t("makeOffer")}
              </button>
            </Tap>
          )}
        </>
      )}

      {panel === "notify" && (
        <WaitlistForm artworkId={artworkId} onDone={() => setPanel(null)} />
      )}
      {(panel === "enquire" || panel === "offer") && (
        <InquiryForm
          artworkId={artworkId}
          withOffer={panel === "offer"}
          onDone={() => setPanel(null)}
        />
      )}
    </div>
  );
}

function WaitlistForm({
  artworkId,
  onDone,
}: {
  artworkId: string;
  onDone: () => void;
}) {
  const locale = useLocale();
  const forms = useTranslations("forms");
  const v = useFieldErrors(
    { email: [required(forms("emailRequired")), email(forms("emailFormat"))] },
    { email: "wl-email" },
  );

  const [state, action, pending] = useActionState<InquiryState, FormData>(
    joinWaitlistAction,
    {},
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(
    formRef,
    Boolean(state.error ?? state.fieldErrors),
  );

  if (state.ok) {
    return (
      <p role="status" className="border-l-2 border-available bg-paper p-4 text-sm text-ink">
        {locale === "ne"
          ? "धन्यवाद। नयाँ कलाकृति आएमा हामी तपाईंलाई सबैभन्दा पहिले जानकारी दिनेछौँ।"
          : "Thank you. We will let you know first when something similar arrives."}
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      action={action}
      /* The submission is driven here rather than left to React.
      
         React resets an uncontrolled form once its action finishes,
         including when the action returns an error — so a message
         about one field used to arrive with every other field
         emptied behind it. Preventing the default stops the reset;
         the action is then dispatched by hand, and only when there
         is something worth sending. The `action` above stays as
         the path for a browser with no JavaScript, where this
         handler never runs. */
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!v.passes(data)) return;

        // Kept, in case the server refuses what the browser allowed.
        remember(data);
        action(data);
      }}
      className="border border-line p-4 space-y-3"
      noValidate
    >
      <input type="hidden" name="artworkId" value={artworkId} />
      <input type="hidden" name="locale" value={locale} />
      <FormError message={state.error} />

      <Field
        label={locale === "ne" ? "इमेल" : "Email"}
        htmlFor="wl-email"
        errors={v.errors.email ?? state.fieldErrors?.email}
      >
        <input
          id="wl-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          onBlur={(e) => v.handleBlur("email", e.target.value)}
          className={inputClass}
          {...fieldAria(
            "wl-email",
            Boolean(v.errors.email ?? state.fieldErrors?.email),
          )}
        />
      </Field>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="flex-1 bg-ink text-paper px-4 py-2.5 text-sm disabled:opacity-50"
        >
          {pending ? "…" : locale === "ne" ? "पठाउनुहोस्" : "Notify me"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="border border-line px-4 py-2.5 text-sm text-ink-muted"
        >
          {locale === "ne" ? "रद्द" : "Cancel"}
        </button>
      </div>
    </form>
  );
}

function InquiryForm({
  artworkId,
  withOffer,
  onDone,
}: {
  artworkId: string;
  withOffer: boolean;
  onDone: () => void;
}) {
  const locale = useLocale();
  const forms = useTranslations("forms");
  const [state, action, pending] = useActionState<InquiryState, FormData>(
    submitInquiryAction,
    {},
  );

  /*
    The enquiry written on a piece's own page, which is where most of
    them are written.

    The offer is the field worth checking hardest. The server drops a
    figure at or below zero SILENTLY, by treating the field as not
    filled in — so without this, somebody offering "-5000" is thanked
    for an enquiry that carries no offer at all, and never learns their
    figure went nowhere.

    Above the "thank you" return below, because a hook cannot sit behind
    a branch: React counts them, and a component that calls four on one
    render and three on the next is a crash.
  */
  const v = useFieldErrors(
    {
      name: [required(forms("nameRequired")), minLength(2, forms("nameShort"))],
      email: [required(forms("emailRequired")), email(forms("emailFormat"))],
      /* Required here too, and international numbers accepted: an
         enquiry is not a delivery, and the gallery rings back. */
      phone: [
        required(forms("phoneRequired")),
        phoneNumber(forms("phoneAnyFormat")),
      ],
      ...(withOffer
        ? {
            offerNpr: [
              required(forms("offerPositive")),
              positiveAmount(forms("offerPositive")),
            ],
          }
        : {}),
    },
    {
      name: "iq-name",
      email: "iq-email",
      phone: "iq-phone",
      offerNpr: "iq-offer",
    },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  if (state.ok) {
    return (
      <p role="status" className="border-l-2 border-available bg-paper p-4 text-sm text-ink">
        {locale === "ne"
          ? "धन्यवाद। हामी चाँडै सम्पर्क गर्नेछौँ।"
          : "Thank you. The gallery will be in touch shortly."}
      </p>
    );
  }


  /** The browser's finding, or the server's where it has not spoken. */
  const f = (field: string) => v.errors[field] ?? state.fieldErrors?.[field];

  return (
    <form
      ref={formRef}
      action={action}
      /* The submission is driven here rather than left to React.
      
         React resets an uncontrolled form once its action finishes,
         including when the action returns an error — so a message
         about one field used to arrive with every other field
         emptied behind it. Preventing the default stops the reset;
         the action is then dispatched by hand, and only when there
         is something worth sending. The `action` above stays as
         the path for a browser with no JavaScript, where this
         handler never runs. */
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!v.passes(data)) return;

        // Kept, in case the server refuses what the browser allowed.
        remember(data);
        action(data);
      }}
      className="border border-line p-4 space-y-3"
      noValidate
    >
      <input type="hidden" name="artworkId" value={artworkId} />
      <input type="hidden" name="type" value={withOffer ? "OFFER" : "PRICE_REQUEST"} />
      <FormError message={state.error} />

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Field
        label={locale === "ne" ? "नाम" : "Name"}
        htmlFor="iq-name"
        errors={f("name")}
      >
        <input
          id="iq-name"
          name="name"
          required
          autoComplete="name"
          onBlur={(e) => v.handleBlur("name", e.target.value)}
          className={inputClass}
          {...fieldAria("iq-name", Boolean(f("name")))}
        />
      </Field>

      <Field
        label={locale === "ne" ? "इमेल" : "Email"}
        htmlFor="iq-email"
        errors={f("email")}
      >
        <input
          id="iq-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          onBlur={(e) => v.handleBlur("email", e.target.value)}
          className={inputClass}
          {...fieldAria("iq-email", Boolean(f("email")))}
        />
      </Field>

      <Field
        label={locale === "ne" ? "फोन" : "Phone"}
        htmlFor="iq-phone"
        errors={f("phone")}
      >
        <input
          id="iq-phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          inputMode="tel"
          onBlur={(e) => v.handleBlur("phone", e.target.value)}
          className={inputClass}
          {...fieldAria("iq-phone", Boolean(f("phone")))}
        />
      </Field>

      {withOffer && (
        <Field
          label={locale === "ne" ? "तपाईंको प्रस्ताव (रु.)" : "Your offer (NPR)"}
          htmlFor="iq-offer"
          errors={f("offerNpr")}
        >
          <input
            id="iq-offer"
            name="offerNpr"
            type="number"
            min="1"
            inputMode="numeric"
            onBlur={(e) => v.handleBlur("offerNpr", e.target.value)}
            className={inputClass}
            {...fieldAria("iq-offer", Boolean(f("offerNpr")))}
          />
        </Field>
      )}

      <Field
        label={locale === "ne" ? "सन्देश" : "Message"}
        htmlFor="iq-message"
        errors={f("message")}
      >
        <textarea id="iq-message" name="message" rows={3} className={inputClass} />
      </Field>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="flex-1 bg-ink text-paper px-4 py-2.5 text-sm disabled:opacity-50"
        >
          {pending ? "…" : locale === "ne" ? "पठाउनुहोस्" : "Send"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="border border-line px-4 py-2.5 text-sm text-ink-muted"
        >
          {locale === "ne" ? "रद्द" : "Cancel"}
        </button>
      </div>
    </form>
  );
}
