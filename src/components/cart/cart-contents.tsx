"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ProtectedImage } from "@/components/gallery/protected-image";
import { useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import {
  cartTotal,
  priceOf,
  removeFromCart,
  useCart,
  type CartLine,
} from "@/lib/cart/store";
import { AuthModal } from "@/components/auth/auth-modal";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import type { Locale } from "@/i18n/routing";
import { Spinner } from "@/components/ui/skeleton";
import {
  beginCheckoutAction,
  validateCartAction,
  type CartLineState,
} from "@/lib/cart/actions";

/**
 * The cart page.
 *
 * Lines live in the browser, but their availability does not: the cart is
 * re-validated against the catalogue on every load, because a guest cart can
 * be days old and a one-of-a-kind piece may well have sold in the meantime.
 * Finding that out here is far better than at the payment step.
 */
export function CartContents() {
  const locale = useLocale();
  const cart = useCart();
  const router = useRouter();
  const [fetched, setFetched] = useState<CartLineState[] | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [askAuth, setAskAuth] = useState(false);
  const [pending, startTransition] = useTransition();
  /** Closed the moment a hold is being taken — see `proceedToCheckout`. */
  const claiming = useRef(false);
  const signedIn = useSignedIn();

  const ids = cart.lines.map((l) => l.artworkId).join(",");

  // An empty cart is derived, not fetched. Setting state from an effect just
  // to represent "nothing to check" causes an extra render for no reason.
  const states: CartLineState[] | null = ids ? fetched : [];
  const setStates = setFetched;

  useEffect(() => {
    if (!ids) return;
    let cancelled = false;
    validateCartAction(ids.split(",")).then((result) => {
      if (!cancelled) setFetched(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const ne = locale === "ne";

  if (cart.lines.length === 0) {
    return (
      <div className="border border-line p-12 text-center">
        <p className="text-ink-muted mb-4">
          {ne ? "तपाईंको कार्ट खाली छ।" : "Your cart is empty."}
        </p>
        <Link
          href="/artworks"
          className="text-sm text-ink underline underline-offset-4"
        >
          {ne ? "ग्यालरी हेर्नुहोस्" : "Browse the gallery"}
        </Link>
      </div>
    );
  }

  const byId = new Map((states ?? []).map((s) => [s.artworkId, s]));
  const unavailable = (states ?? []).filter((s) => !s.available);
  const total = cartTotal(
    cart.lines.filter((l) => byId.get(l.artworkId)?.available !== false),
  );

  function reasonText(reason: CartLineState["reason"]): string {
    switch (reason) {
      case "SOLD":
        return ne ? "बिक्री भइसकेको" : "Now sold";
      case "RESERVED":
        return ne ? "अर्को ग्राहकले राखेको" : "Reserved by another buyer";
      case "ON_LOAN":
        return ne ? "प्रदर्शनीमा" : "On loan to an exhibition";
      case "PRICE_ON_REQUEST":
        return ne ? "मूल्यका लागि सोध्नुहोस्" : "Price on request";
      default:
        return ne ? "अब उपलब्ध छैन" : "No longer available";
    }
  }

  /**
   * The dialog is a question, not a gate.
   *
   * A guest is asked once, on the way out of the cart, whether they would
   * rather have an account — signing in here means the order lands in
   * their history and the address book fills the next form in for them.
   * It closes on the X, on Escape, on the backdrop and on "continue
   * without an account", and all four lead to the same checkout. The
   * gallery sells to guests and the copy under this button has said so
   * for as long as there has been a button.
   *
   * Only while `signedIn` is FALSE: `null` means the answer has not come
   * back yet, and asking somebody who is already signed in to sign in is
   * the one way this is worse than not asking.
   */
  function handleCheckout() {
    if (signedIn === false) {
      setAskAuth(true);
      return;
    }
    proceedToCheckout();
  }

  /**
   * Takes the hold here, then hands over to the checkout page.
   *
   * The reservation is claimed before navigating rather than on the checkout
   * page alone, so a piece that has just gone is reported against the cart
   * line the visitor is looking at instead of on a page they have not read
   * yet. The checkout page re-takes the same hold on mount, which extends it
   * rather than conflicting — see `reserveOriginal`.
   */
  function proceedToCheckout() {
    /*
      One claim per press. `pending` is state and arrives a render later,
      so a double click can get two reservations away for the same cart —
      and the second one can collide with the first and report the piece
      as taken by somebody else, who is the same person.
    */
    if (claiming.current) return;
    claiming.current = true;

    setCheckoutError(null);
    startTransition(async () => {
      const available = cart.lines
        .filter((l) => byId.get(l.artworkId)?.available !== false)
        .map((l) => l.artworkId);

      const result = await beginCheckoutAction(cart.cartId, available);

      if (!result.ok) {
        // Re-validate so the newly-taken pieces are marked in the list rather
        // than only named in an error message.
        const fresh = await validateCartAction(
          cart.lines.map((l) => l.artworkId),
        );
        setStates(fresh);
        claiming.current = false;
        setCheckoutError(
          ne
            ? "केही कलाकृति भर्खरै अनुपलब्ध भए। कृपया कार्ट हेर्नुहोस्।"
            : "Some pieces became unavailable just now. Please review your cart.",
        );
        return;
      }

      router.push("/checkout");
      // Left closed: the hold is taken and the next page is on its way.
      // Pressing again from the cart would only re-claim what is already
      // claimed, and the checkout page extends the same hold on arrival.
    });
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
      <div>
        {unavailable.length > 0 && (
          <div
            role="alert"
            className="border-l-2 border-danger bg-paper p-4 mb-6 text-sm"
          >
            <p className="text-danger">
              {ne
                ? "तलका केही कलाकृति अब उपलब्ध छैनन्।"
                : "Some pieces below are no longer available."}
            </p>
          </div>
        )}

        <ul className="border-t border-line">
          {cart.lines.map((line) => (
            <CartRow
              key={line.artworkId}
              line={line}
              state={byId.get(line.artworkId)}
              locale={locale}
              reasonText={reasonText}
              loading={states === null}
            />
          ))}
        </ul>
      </div>

      <aside className="lg:sticky lg:top-8 lg:self-start border border-line p-6">
        <h2 className="text-xl text-ink mb-5">
          {ne ? "सारांश" : "Summary"}
        </h2>

        <div className="flex justify-between border-b border-line pb-3 mb-3">
          <span className="text-ink-muted">{ne ? "जम्मा" : "Subtotal"}</span>
          <span className="text-ink tabular-nums">
            Rs {total.toLocaleString(ne ? "ne-NP" : "en-IN")}
          </span>
        </div>

        <p className="text-xs text-ink-faint mb-5">
          {ne
            ? "ढुवानी शुल्क भुक्तानीको समयमा गणना गरिन्छ।"
            : "Shipping is calculated at checkout."}
        </p>

        {checkoutError && (
          <p role="status" className="border-l-2 border-accent bg-paper p-3 mb-4 text-sm text-ink">
            {checkoutError}
          </p>
        )}

        {/*
          A button that is waiting SAYS SO.

          It had two silent states: disabled while the cart was being
          checked against the catalogue, and a bare word swap while the
          hold was being taken and the next page fetched. Both are a
          second or more on a real connection, and a button that does
          nothing for a second is a button people press again.

          The spinner is the one in components/ui/skeleton.tsx, which
          documents itself as being for exactly this and had, until now,
          not a single caller.
        */}
        <button
          type="button"
          onClick={handleCheckout}
          disabled={pending || states === null || total === 0}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink text-paper px-6 py-3.5 text-sm hover:bg-deep transition-colors disabled:opacity-50"
        >
          {(pending || states === null) && <Spinner />}
          {pending
            ? ne
              ? "भुक्तानीतर्फ लैजाँदै…"
              : "Taking you to checkout…"
            : states === null
              ? ne
                ? "उपलब्धता जाँच हुँदै…"
                : "Checking availability…"
              : ne
                ? "भुक्तानीतर्फ"
                : "Proceed to checkout"}
        </button>

        <p className="mt-4 text-xs text-ink-faint">
          {ne
            ? "खाता बिना नै किन्न सकिन्छ।"
            : "You can buy without creating an account."}
        </p>
      </aside>

      {askAuth && (
        <AuthModal
          locale={locale as Locale}
          /* Sign in first, not create account first: the visitor this
             interrupts most often is a returning buyer, and the other
             mode is one click away inside the dialog. */
          initialMode="login"
          note={
            ne
              ? "साइन इन गर्नुभयो भने अर्डर तपाईंको खातामा सुरक्षित हुन्छ र ठेगाना अर्को पटक आफैँ भरिन्छ।"
              : "Signing in keeps this order in your history and fills your address in next time."
          }
          onClose={() => setAskAuth(false)}
          onSignedIn={proceedToCheckout}
          secondary={{
            label: ne
              ? "लगइन नगरी अगाडि बढ्नुहोस्"
              : "Continue without logging in",
            onClick: proceedToCheckout,
          }}
        />
      )}
    </div>
  );
}

function CartRow({
  line,
  state,
  locale,
  reasonText,
  loading,
}: {
  line: CartLine;
  state: CartLineState | undefined;
  locale: string;
  reasonText: (r: CartLineState["reason"]) => string;
  loading: boolean;
}) {
  const ne = locale === "ne";
  const title = (ne && line.titleNe) || line.titleEn;
  const unavailable = state && !state.available;

  return (
    <li className="flex gap-4 border-b border-line py-5">
      <div
        data-artwork-figure
        className="relative w-24 h-28 shrink-0 bg-paper-deep"
      >
        {line.imageUrl && (
          <ProtectedImage
            src={line.imageUrl}
            alt=""
            fill
            sizes="96px"
            className={`object-cover ${unavailable ? "opacity-40" : ""}`}
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p
          lang={ne && line.titleNe ? "ne-NP" : "en"}
          className={`text-lg ${unavailable ? "text-ink-faint" : "text-ink"}`}
        >
          {title}
        </p>

        {loading ? (
          <p className="text-xs text-ink-faint mt-1">
            {ne ? "जाँच हुँदै…" : "Checking availability…"}
          </p>
        ) : unavailable ? (
          <p className="text-sm text-danger mt-1">{reasonText(state.reason)}</p>
        ) : (
          <p className="text-ink tabular-nums mt-1">
            Rs{" "}
            {priceOf(line).toLocaleString(ne ? "ne-NP" : "en-IN")}
          </p>
        )}

        <button
          type="button"
          onClick={() => removeFromCart(line.artworkId)}
          className="mt-2 text-xs text-ink-faint hover:text-danger underline underline-offset-4"
        >
          {ne ? "हटाउनुहोस्" : "Remove"}
        </button>
      </div>
    </li>
  );
}
