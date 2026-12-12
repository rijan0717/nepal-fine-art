import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { INTEGRATION_GROUPS } from "@/lib/integrations/catalogue";
import { getIntegrationState } from "@/lib/integrations/queries";
import { IntegrationGroupForm } from "@/components/admin/integrations-form";

export const metadata = { title: "Keys and services", robots: { index: false } };

/**
 * The keys that turn features on.
 *
 * Email delivery and Google sign-in were both environment variables,
 * which made each of them a redeploy by a developer. Neither is a
 * developer's decision — one is a contract with a provider, the other an
 * account in the Google console — so they are entered here.
 *
 * Separate from "System status", which reports and edits nothing, and
 * from "Gallery details", which holds facts about the business rather
 * than about the software.
 */
export default async function AdminIntegrationsPage() {
  await requireRole("ADMIN");

  const state = await getIntegrationState();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return (
    <div className="max-w-3xl">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Keys and services</h1>
        <p className="text-ink-muted mt-1">
          Paste a key and the feature it belongs to switches on. Keys are
          encrypted before they are stored and are never shown back to you
          — only the last four characters, so you can tell which one is in
          place.
        </p>
      </div>

      <div className="space-y-6">
        {INTEGRATION_GROUPS.map((group) => (
          <IntegrationGroupForm
            key={group.id}
            group={group}
            state={state[group.id]}
            redirectUri={
              group.id === "google"
                ? `${origin}/api/auth/google/callback`
                : undefined
            }
          />
        ))}
      </div>

      <p className="mt-8 text-xs text-ink-faint">
        A key set in the environment still works and is reported as such;
        anything entered here takes precedence over it. Because keys are
        encrypted with <code>AUTH_SECRET</code>, changing that secret means
        entering them again.{" "}
        <Link
          href="/admin/settings"
          className="underline underline-offset-4 hover:text-ink"
        >
          System status
        </Link>{" "}
        shows what is reaching the outside world.
      </p>
    </div>
  );
}

// Personalised: reads the session cookie, so it renders per request.
export const instant = false;
