import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { requireAccount } from "@/lib/auth/guards";
import { getProfile } from "@/lib/account/queries";
import { signOutEverywhereAction } from "@/lib/account/actions";
import { ProfileForm } from "@/components/account/profile-form";
import { PasswordForm } from "@/components/account/password-form";

export const metadata = { title: "Your account" };

/**
 * The profile page.
 *
 * Two forms rather than one. A password change revokes every other session
 * and re-issues this one, which is not something that should happen because
 * somebody corrected a typo in their name and pressed Save.
 */
export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const session = await requireAccount();
  const profile = await getProfile(session.id);
  if (!profile) notFound();

  const l = locale as Locale;
  const t = await getTranslations("account");

  return (
    <div className="grid gap-16 lg:grid-cols-2">
      <section>
        <h2 className="text-2xl text-ink mb-6">{t("profileTitle")}</h2>
        <ProfileForm
          name={profile.name}
          email={profile.email}
          preferredLocale={profile.preferredLocale}
          marketingConsent={profile.marketingConsent}
        />
        <p className="mt-6 text-xs text-ink-faint">
          {t("memberSince")}{" "}
          <time dateTime={profile.memberSince.toISOString()}>
            {profile.memberSince.toLocaleDateString(
              l === "ne" ? "ne-NP" : "en-GB",
              { month: "long", year: "numeric" },
            )}
          </time>
        </p>
      </section>

      <section>
        <h2 className="text-2xl text-ink mb-6">{t("securityTitle")}</h2>
        <PasswordForm hasPassword={profile.hasPassword} />

        <div className="mt-10 border-t border-line pt-6 max-w-md">
          <p className="text-sm text-ink-muted mb-1">
            {profile.activeSessions === 1
              ? t("sessionsOne")
              : t("sessionsMany", { count: profile.activeSessions })}
          </p>
          <p className="text-xs text-ink-faint mb-4">
            {t("signOutEverywhereHint")}
          </p>
          {/* A form, not a link: it changes state, so it must not be
              reachable by a prefetch or a crawler following a GET. */}
          <form action={signOutEverywhereAction}>
            <button
              type="submit"
              className="border border-line px-5 py-2.5 text-sm text-ink hover:border-ink transition-colors"
            >
              {t("signOutEverywhere")}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

// Personalised: reads the session and this customer's own record, so it is
// rendered per request rather than prerendered.
export const instant = false;
