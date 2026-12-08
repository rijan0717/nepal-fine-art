"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { submitReviewAction, type ReviewState } from "@/lib/reviews/actions";
import { AuthModal, type AuthMode } from "@/components/auth/auth-modal";

/**
 * Rate a piece, and say why.
 *
 * THE SIGNED-OUT PATH. A visitor who is not signed in still sees the
 * stars and can press one — being told "sign in first" before you have
 * expressed any interest is a worse experience than being told it at
 * the moment it becomes true. Pressing a star opens the modal below.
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
   * One is local — a signed-out visitor pressed a star. The other is the
   * server refusing a submission for want of an account, which arrives
   * as `needsAccount` on the action's state. Copying that flag into
   * state inside an effect is a cascading render; deriving it is not.
   * Dismissal remembers WHICH result was dismissed, so the next refusal
   * opens the dialog again rather than being swallowed by a stale flag.
   */
  const [openedByStar, setOpenedByStar] = useState(false);
  const [dismissed, setDismissed] = useState<ReviewState | null>(null);
  /** Which auth form is over the prompt, if any. */
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const modal = openedByStar || (Boolean(state.needsAccount) && dismissed !== state);

  function closeModal() {
    setOpenedByStar(false);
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
                onChange={() => {
                  // Signed out: say why, and do not pretend the star
                  // was accepted.
                  if (!signedIn) {
                    setOpenedByStar(true);
                    return;
                  }
                  setRating(value);
                }}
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
              setOpenedByStar(true);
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

      {modal && !authMode && (
        <AccountModal
          locale={locale}
          onClose={closeModal}
          onAuth={setAuthMode}
        />
      )}

      {authMode && (
        <AuthModal
          locale={locale}
          initialMode={authMode}
          onClose={() => setAuthMode(null)}
          /* Signed in. Drop the prompt as well, so the refreshed page
             shows the form ready to submit rather than the dialog that
             asked them to sign in a moment ago. */
          onSignedIn={closeModal}
        />
      )}
    </>
  );
}

/**
 * "Please create an account to review."
 *
 * A real modal dialog: focus moves into it, Escape closes it, a click on
 * the backdrop closes it, and focus returns to where it came from. The
 * cross in the corner is the obvious way out and is a real button with a
 * name, not a decorative ×.
 */
function AccountModal({
  locale,
  onClose,
  onAuth,
}: {
  locale: Locale;
  onClose: () => void;
  /** Swap this prompt for the real sign-up / sign-in form. */
  onAuth: (mode: AuthMode) => void;
}) {
  const ne = locale === "ne";
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    returnTo.current = document.activeElement;
    closeButton.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    // The page behind must not scroll while a dialog is over it.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      (returnTo.current as HTMLElement | null)?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/40 p-4"
      // A click that both starts and ends on the backdrop closes it. A
      // drag that began inside the panel does not, which is what makes
      // selecting text in the dialog not dismiss it.
      onMouseDown={(event) => {
        if (!panel.current?.contains(event.target as Node)) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-account-title"
        className="relative w-full max-w-sm border border-line bg-paper p-6 shadow-[0_24px_64px_rgba(28,25,23,0.2)]"
      >
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 text-ink-faint hover:text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
          <span className="sr-only">{ne ? "बन्द गर्नुहोस्" : "Close"}</span>
        </button>

        <h2 id="review-account-title" className="text-xl text-ink pr-8">
          {ne
            ? "समीक्षा लेख्न खाता बनाउनुहोस्"
            : "Please create an account to review"}
        </h2>

        <p className="mt-2 text-sm text-ink-muted">
          {ne
            ? "मूल्याङ्कन र समीक्षाहरू खाता भएका आगन्तुकबाट मात्र लिइन्छ, ताकि हरेक समीक्षा कसले लेखेको हो थाहा होस्। किन्नका लागि भने खाता चाहिँदैन।"
            : "Ratings come from account holders only, so every review on the site belongs to someone. You still do not need an account to buy."}
        </p>

        {/* Buttons, not links to /register and /login.
            A visitor who has just chosen a rating and typed a paragraph
            and then follows a link loses both — they come back, if they
            come back, to an empty form. These open the same forms over
            the page instead, and the rating and text survive. */}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onAuth("register")}
            className="bg-ink text-paper px-4 py-2.5 text-sm hover:bg-deep transition-colors"
          >
            {ne ? "खाता बनाउनुहोस्" : "Create an account"}
          </button>
          <button
            type="button"
            onClick={() => onAuth("login")}
            className="border border-line px-4 py-2.5 text-sm text-ink hover:border-ink transition-colors"
          >
            {ne ? "साइन इन" : "Sign in"}
          </button>
        </div>
      </div>
    </div>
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
