"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { submitReviewAction, type ReviewState } from "@/lib/reviews/actions";
import { AuthModal, type AuthMode } from "@/components/auth/auth-modal";

/**
 * Rate a piece, and say why.
 *
 * THE SIGNED-OUT PATH. A visitor who is not signed in sees the whole
 * form and can use all of it — choose a rating, write their paragraph —
 * and is asked for an account at Submit, the one point where it is
 * actually required. Being told "sign in first" for touching a star is
 * being refused before you have asked for anything.
 *
 * What they are asked for is the sign-up form itself, over the page,
 * carrying the reason above the fields. Nothing typed is lost to it:
 * the dialog sits above this form rather than navigating away from it.
 *
 * The check that MATTERS is on the server: `submitReviewAction` refuses
 * without a session whatever this component believes, and returns
 * `needsAccount` so a stale page opens the same modal rather than
 * showing a confusing error.
 *
 * MODERATION IS STATED. On success the message says the review has been
 * sent for approval. Implying it is live would have the reviewer reload
 * the page hunting for their own words.
 */
export function ReviewForm({
  artworkId,
  locale,
  signedIn,
}: {
  artworkId: string;
  locale: Locale;
  signedIn: boolean;
}) {
  const ne = locale === "ne";
  const [state, action, pending] = useActionState<ReviewState, FormData>(
    submitReviewAction,
    {},
  );

  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const confirmation = useRef<HTMLParagraphElement>(null);

  /**
   * The modal opens for two reasons, and neither is stored twice.
   *
   * One is local — a signed-out visitor pressed Submit. The other is the
   * server refusing a submission for want of an account, which arrives
   * as `needsAccount` on the action's state. Copying that flag into
   * state inside an effect is a cascading render; deriving it is not.
   * Dismissal remembers WHICH result was dismissed, so the next refusal
   * opens the dialog again rather than being swallowed by a stale flag.
   */
  const [openedBySubmit, setOpenedBySubmit] = useState(false);
  const [dismissed, setDismissed] = useState<ReviewState | null>(null);
  /** Which form the dialog opens on. Registering, unless they say otherwise
   *  inside it — somebody stopped at a review by the want of an account is,
   *  far more often than not, somebody who has not got one. */
  const [authMode] = useState<AuthMode>("register");
  const modal =
    openedBySubmit || (Boolean(state.needsAccount) && dismissed !== state);

  function closeModal() {
    setOpenedBySubmit(false);
    setDismissed(state);
  }

  useEffect(() => {
    if (state.ok) confirmation.current?.focus();
  }, [state.ok]);

  if (state.ok) {
    return (
      <p
        ref={confirmation}
        tabIndex={-1}
        role="status"
        className="border-l-2 border-available bg-paper px-4 py-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {/* Which of the two things happened, rather than one message
            that is misleading half the time: a four-star review is on
            the page already and a one-star review is not. */}
        {state.published
          ? ne
            ? "धन्यवाद। तपाईंको समीक्षा प्रकाशित भयो।"
            : "Thank you. Your review is published."
          : ne
            ? "धन्यवाद। तपाईंको समीक्षा स्वीकृतिका लागि पठाइयो।"
            : "Thank you. Your review has been sent to the gallery and will appear once it has been read."}
      </p>
    );
  }

  const shown = hovered || rating;

  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="artworkId" value={artworkId} />
        <input type="hidden" name="rating" value={rating} />

        {/*
          A radio group, not five buttons.

          Five buttons would each need their own pressed state and would
          be announced as five unrelated controls. A group of radios is
          what "choose one of five" is, arrow keys work without being
          implemented, and the chosen value posts itself.
        */}
        <fieldset
          onMouseLeave={() => setHovered(0)}
          className="flex items-center gap-1"
        >
          <legend className="text-sm text-ink mb-2">
            {ne ? "तपाईंको मूल्याङ्कन" : "Your rating"}
          </legend>

          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              onMouseEnter={() => setHovered(value)}
              className="cursor-pointer p-0.5"
            >
              <input
                type="radio"
                name="ratingChoice"
                value={value}
                checked={rating === value}
                /* The star is accepted whoever presses it, signed in or
                   not. Interrupting at the star was the wrong moment: a
                   visitor who has not yet decided to say anything is
                   handed a sign-up form for pointing at a rating, and
                   the dialog arrives before they have spent anything
                   worth protecting. The account is asked for at submit,
                   where it is genuinely required — and by then the
                   rating is already theirs to lose, which is what makes
                   the ask reasonable. */
                onChange={() => setRating(value)}
                className="sr-only peer"
              />
              <StarGlyph
                filled={value <= shown}
                className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
              />
              <span className="sr-only">
                {ne ? `${value} तारा` : `${value} star${value === 1 ? "" : "s"}`}
              </span>
            </label>
          ))}
        </fieldset>

        {state.fieldErrors?.rating && (
          <p className="text-sm text-sold">{state.fieldErrors.rating[0]}</p>
        )}

        <div>
          <label htmlFor="review-body" className="block text-sm text-ink mb-1.5">
            {ne ? "तपाईंको समीक्षा (वैकल्पिक)" : "Your review (optional)"}
          </label>
          <textarea
            id="review-body"
            name="body"
            rows={4}
            maxLength={2000}
            placeholder={
              ne
                ? "यो कलाकृतिबारे तपाईंलाई के मन पर्‍यो?"
                : "What drew you to this piece?"
            }
            className="w-full border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
          />
        </div>

        {state.error && <p className="text-sm text-sold">{state.error}</p>}

        <button
          type="submit"
          disabled={pending}
          onClick={(event) => {
            if (!signedIn) {
              event.preventDefault();
              setOpenedBySubmit(true);
            }
          }}
          className="bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors disabled:opacity-60"
        >
          {pending
            ? ne
              ? "पठाउँदै…"
              : "Sending…"
            : ne
              ? "समीक्षा पठाउनुहोस्"
              : "Submit review"}
        </button>
      </form>

      {/*
        ONE DIALOG, NOT TWO.

        This used to open on a prompt — "please create an account to
        review" over two buttons — and the real form only arrived after a
        second press. That is a door in front of a door: the explanation
        it carried fits above the fields perfectly well, and every press
        between a visitor and the thing they came to do is somewhere to
        give up. The sign-in form is one line below, for the minority who
        already have an account.
      */}
      {modal && (
        <AuthModal
          locale={locale}
          initialMode={authMode}
          note={
            ne
              ? "मूल्याङ्कन र समीक्षाहरू खाता भएका आगन्तुकबाट मात्र लिइन्छ, ताकि हरेक समीक्षा कसले लेखेको हो थाहा होस्। किन्नका लागि भने खाता चाहिँदैन।"
              : "Ratings come from account holders only, so every review on the site belongs to someone. You still do not need an account to buy."
          }
          onClose={closeModal}
          /* Signed in. Drop the prompt as well, so the refreshed page
             shows the form ready to submit rather than the dialog that
             asked them to sign in a moment ago. */
          onSignedIn={closeModal}
        />
      )}
    </>
  );
}

function StarGlyph({
  filled,
  className = "",
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-7 w-7 text-accent transition-transform hover:scale-110 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
