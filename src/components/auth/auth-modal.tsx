"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ModalShell } from "@/components/ui/modal";
import { GoogleButton } from "@/components/auth/google-button";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/skeleton";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import {
  email,
  minLength,
  required,
  useFieldErrors,
} from "@/lib/forms/validation";
import { loginAction, registerAction, type AuthState } from "@/lib/auth/actions";

export type AuthMode = "register" | "login";

/**
 * Creating an account, or signing in, without leaving the page.
 *
 * The review dialog used to offer two links to `/register` and `/login`. A
 * visitor who had just chosen a rating and written a paragraph followed one
 * and lost the lot — the page they came back to, if they found their way
 * back at all, was a fresh one with an empty form. Asking somebody to make
 * an account is already friction; making them pay for it with their work is
 * what turns friction into abandonment.
 *
 * So the same forms run here instead. `inPlace` tells the action not to
 * redirect, and on success the router refreshes: the server re-renders the
 * page with the new session, the review form sees `signedIn`, and the
 * rating and text the visitor typed are still sitting there.
 *
 * It uses the real `registerAction` and `loginAction`, not a copy. A second
 * implementation of sign-in is a second place for a password rule, a rate
 * limit or a session flag to be wrong.
 */
export function AuthModal({
  locale,
  initialMode = "register",
  note,
  onClose,
  onSignedIn,
  secondary,
}: {
  locale: Locale;
  initialMode?: AuthMode;
  /** Why the caller needs an account — "ratings come from account holders
   *  only", and whatever reason the next caller has. Shown under the lead
   *  in BOTH modes, because the reason does not stop being true when the
   *  visitor turns out to have an account already. */
  note?: string;
  onClose: () => void;
  /** Called after the session exists and the page has been refreshed. */
  onSignedIn?: () => void;
  /**
   * The way out that is not signing in.
   *
   * A dialog that only offers an account is a wall, and the gallery sells
   * to guests. Where the caller has somewhere else for the visitor to go
   * — "carry on to checkout without an account" — it says so here, and
   * the dialog closes on the way.
   */
  secondary?: { label: string; onClick: () => void };
}) {
  const ne = locale === "ne";
  const t = useTranslations("auth");
  const forms = useTranslations("forms");
  const router = useRouter();
  const titleId = useId();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const isRegister = mode === "register";

  const action = isRegister ? registerAction : loginAction;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    action,
    {},
  );

  /**
   * Signed in: refresh, then stand down.
   *
   * `router.refresh()` rather than a reload — a reload would throw away
   * exactly what this component exists to protect. The refresh re-runs the
   * server components with the new session cookie, so everything that was
   * typed into a plain client-side field survives it.
   */
  useEffect(() => {
    if (!state.ok) return;
    router.refresh();
    onSignedIn?.();
    onClose();
  }, [state.ok, router, onSignedIn, onClose]);

  /*
    The same rules the sign-in page applies, because it is the same
    sign-in. A password length is only judged when one is being chosen:
    holding an existing password to today's rule would lock out an
    account made under yesterday's.
  */
  const v = useFieldErrors(
    {
      ...(isRegister
        ? {
            name: [
              required(forms("nameRequired")),
              minLength(2, forms("nameShort")),
            ],
          }
        : {}),
      email: [required(forms("emailRequired")), email(forms("emailFormat"))],
      password: isRegister
        ? [
            required(forms("passwordRequired")),
            minLength(10, forms("passwordShort")),
          ]
        : [required(forms("passwordRequired"))],
    },
    {
      name: "auth-modal-name",
      email: "auth-modal-email",
      password: "auth-modal-password",
    },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  const err = (field: string) =>
    v.errors[field]?.[0] ?? state.fieldErrors?.[field]?.[0];

  return (
    <ModalShell
      titleId={titleId}
      onClose={onClose}
      closeLabel={ne ? "बन्द गर्नुहोस्" : "Close"}
      width="md"
      autoFocus="first-field"
    >
      {/*
        The gallery's mark, over the form.

        A dialog asking for a name, an email address and a password is the
        one place on the site where a visitor is entitled to ask whose form
        this is — it appears over whatever they were reading, and it looks
        like every other sign-up box on the web. The mark answers that
        before they type.

        `next/image` directly rather than `BrandMark`, which reads the
        filesystem at module load and so cannot cross into a client
        component. `alt=""` because the heading below already names the
        gallery, and a screen reader does not need to hear it twice.
      */}
      <Image
        src="/brand/logo.svg"
        alt=""
        width={56}
        height={54}
        className="h-auto w-14"
      />

      <h2 id={titleId} className="mt-4 font-display text-2xl text-ink pr-8">
        {isRegister ? t("createAccount") : t("signIn")}
      </h2>
      <p className="mt-2 text-sm text-ink-muted">
        {isRegister ? t("registerLead") : t("loginLead")}
      </p>
      {note && <p className="mt-2 text-sm text-ink-muted">{note}</p>}

      {/* `key` on the form, so switching between the two modes clears the
          fields rather than carrying a half-typed registration into the
          sign-in form. */}
      <form
        key={mode}
        ref={formRef}
        action={formAction}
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
          formAction(data);
        }}
        className="mt-5 space-y-4"
        noValidate
      >
        {/* The flag that stops the action redirecting. See AuthState.ok. */}
        <input type="hidden" name="inPlace" value="1" />

        {isRegister && (
          <Field label={t("name")} error={err("name")} htmlFor="auth-modal-name">
            <input
              id="auth-modal-name"
              name="name"
              autoComplete="name"
              required
              maxLength={120}
              onBlur={(e) => v.handleBlur("name", e.target.value)}
              className={FIELD}
            />
          </Field>
        )}

        <Field label={t("email")} error={err("email")} htmlFor="auth-modal-email">
          <input
            id="auth-modal-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            onBlur={(e) => v.handleBlur("email", e.target.value)}
            className={FIELD}
          />
        </Field>

        <Field
          label={t("password")}
          error={err("password")}
          htmlFor="auth-modal-password"
          hint={isRegister ? t("passwordHint") : undefined}
        >
          <PasswordInput
            id="auth-modal-password"
            name="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            hasError={Boolean(err("password"))}
            hasHint={isRegister}
            onBlur={(e) => v.handleBlur("password", e.target.value)}
          />
        </Field>

        {state.error && (
          <p role="alert" className="text-sm text-sold">
            {state.error}
          </p>
        )}

        {/* Only in sign-in. Offering a password reset to somebody who is
            in the middle of choosing a password is an invitation to leave
            a form they have nearly finished. */}
        {!isRegister && (
          <p className="text-right">
            <Link
              href="/forgot-password"
              className="text-sm text-ink-muted underline underline-offset-4 hover:text-ink transition-colors"
            >
              {t("forgotPassword")}
            </Link>
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 bg-ink text-paper px-5 py-2.5 text-sm hover:bg-deep transition-colors disabled:opacity-60"
        >
          {/* Signing in is a network round trip and a page refresh; the
              word alone left the dialog looking frozen. */}
          {pending && <Spinner />}
          {pending
            ? ne
              ? "पठाउँदै…"
              : "Working…"
            : isRegister
              ? t("createAccount")
              : t("signIn")}
        </button>
      </form>

      <p className="mt-4 text-sm text-ink-muted">
        {isRegister ? t("haveAccount") : t("noAccount")}{" "}
        <button
          type="button"
          onClick={() => setMode(isRegister ? "login" : "register")}
          className="text-ink underline underline-offset-4 hover:text-deep transition-colors"
        >
          {isRegister ? t("signIn") : t("createAccount")}
        </button>
      </p>

      {/* A rule with a word in it, because "or continue with" between two
          plain lines is how every sign-in box on the web says this, and a
          dialog is the wrong place to be original about a convention. */}
      <div className="mt-6 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs uppercase tracking-wider text-ink-faint">
          {t("or")}
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="mt-4">
        <GoogleButton label={t("continueWithGoogle")} />
      </div>

      {secondary && (
        <button
          type="button"
          onClick={() => {
            onClose();
            secondary.onClick();
          }}
          className="mt-5 w-full text-center text-sm text-ink-muted underline underline-offset-4 hover:text-ink transition-colors"
        >
          {secondary.label}
        </button>
      )}
    </ModalShell>
  );
}

const FIELD =
  "w-full border border-line bg-paper px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none";

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted mb-1.5"
      >
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
      {/* Announced, not merely shown: this dialog's fields are the one
          place where somebody signing in with a screen reader would
          otherwise be left pressing a button that quietly refuses. */}
      {error && (
        <p role="alert" className="mt-1 text-xs text-sold">
          {error}
        </p>
      )}
    </div>
  );
}
