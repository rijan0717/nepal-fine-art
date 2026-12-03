import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { isResetTokenValid } from "@/lib/auth/reset";
import { ResetPasswordForm } from "@/components/auth/reset-forms";

export const metadata = {
  title: "Choose a new password",
  // A reset link must never be indexed, and must never be sent on as a
  // referrer to a third party.
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  const t = await getTranslations("auth");

  // Checked before rendering so an expired link says so immediately, rather
  // than letting someone type a new password twice and only then be told.
  const valid = await isResetTokenValid(token);

  return (
    <div className="container-reading max-w-sm py-20">
      <h1 className="text-3xl text-ink mb-2">{t("resetTitle")}</h1>

      {valid ? (
        <>
          <p className="text-sm text-ink-muted mb-8">{t("resetLead")}</p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <>
          <p
            role="alert"
            className="border-l-2 border-danger bg-paper p-4 text-sm text-danger my-6"
          >
            {t("resetInvalid")}
          </p>
          <Link
            href="/forgot-password"
            className="text-sm text-ink underline underline-offset-4"
          >
            {t("forgotSend")}
          </Link>
        </>
      )}
    </div>
  );
}

// Reads a one-time token from the query and hits the database, so it is
// rendered per request rather than prerendered.
export const instant = false;
