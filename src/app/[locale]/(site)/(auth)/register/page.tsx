import { getTranslations } from "next-intl/server";
import { registerAction, getSession } from "@/lib/auth/actions";
import { isNextKey } from "@/lib/auth/redirects";
import { isGoogleEnabled } from "@/lib/auth/google";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { SignedInPanel } from "@/components/auth/signed-in-panel";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getSession();
  const { next } = await searchParams;
  const t = await getTranslations("auth");

  if (session) {
    return (
      <div>
        <SignedInPanel user={session} />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-4xl text-ink mb-2">{t("registerTitle")}</h1>
      <p className="text-sm text-ink-muted mb-8">{t("registerLead")}</p>

      <CredentialsForm
        mode="register"
        action={registerAction}
        googleEnabled={await isGoogleEnabled()}
        next={isNextKey(next) ? next : undefined}
      />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
