import { getTranslations } from "next-intl/server";
import { currentLocale } from "@/i18n/server";
import { redirect } from "next/navigation";
import { localePath } from "@/lib/seo/urls";
import { registerAction, getSession } from "@/lib/auth/actions";
import { isGoogleEnabled } from "@/lib/auth/google";
import { CredentialsForm } from "@/components/auth/credentials-form";

export const metadata = { title: "Create an account" };

export default async function RegisterPage() {
  if (await getSession()) redirect(localePath(await currentLocale(), "/"));

  const t = await getTranslations("auth");

  return (
    <div className="container-reading max-w-sm py-20">
      <h1 className="text-3xl text-ink mb-2">{t("registerTitle")}</h1>
      <p className="text-sm text-ink-muted mb-8">{t("registerLead")}</p>

      <CredentialsForm
        mode="register"
        action={registerAction}
        googleEnabled={isGoogleEnabled()}
      />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
