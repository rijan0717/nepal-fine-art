import { getTranslations } from "next-intl/server";
import { loginAction, getSession } from "@/lib/auth/actions";
import { isNextKey } from "@/lib/auth/redirects";
import { isGoogleEnabled } from "@/lib/auth/google";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { SignedInPanel } from "@/components/auth/signed-in-panel";

export const metadata = { title: "Sign in" };

/** Reason codes the Google callback redirects back with, mapped to copy. An
 *  unknown code shows nothing rather than echoing the query string back into
 *  the page. */
const ERRORS: Record<string, string> = {
  cancelled: "errorCancelled",
  google_failed: "errorGoogleFailed",
  state_mismatch: "errorStateMismatch",
  google_unavailable: "errorGoogleUnavailable",
  account_closed: "errorAccountClosed",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const session = await getSession();

  const { error, next } = await searchParams;
  const t = await getTranslations("auth");
  const key = error ? ERRORS[error] : undefined;

  // Signed in already: say so and offer the ways out, rather than
  // redirecting to the home page and leaving them to work out why.
  if (session) {
    return (
      <div className="container-reading max-w-sm py-20">
        <SignedInPanel user={session} />
      </div>
    );
  }

  return (
    <div className="container-reading max-w-sm py-20">
      <h1 className="text-3xl text-ink mb-2">{t("loginTitle")}</h1>
      <p className="text-sm text-ink-muted mb-8">{t("loginLead")}</p>

      <CredentialsForm
        mode="login"
        action={loginAction}
        googleEnabled={isGoogleEnabled()}
        notice={key ? t(key) : undefined}
        next={isNextKey(next) ? next : undefined}
      />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
