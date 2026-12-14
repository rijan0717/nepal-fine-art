/**
 * The keys the gallery can enter for itself.
 *
 * Pure — no database, no `server-only` — so the admin form and the server
 * action can read the same field list without pulling the decryption code
 * into a browser bundle. Same split as `settings/site.ts`.
 *
 * WHY THESE LIVE IN THE DATABASE
 *
 * Both of these used to be environment variables, which meant that turning
 * on email, or turning on Google sign-in, was a redeploy performed by a
 * developer. Neither is a developer's decision: one is a procurement
 * choice the gallery makes with a provider, the other is an account the
 * gallery opens in the Google console. A setting that the owner cannot
 * change without us is a setting that does not get changed.
 *
 * The environment is kept as the FALLBACK rather than removed, so an
 * existing deployment carries on working untouched and a key can still be
 * injected by a platform's secret store if that is how the gallery would
 * rather do it. The database wins when both are present, because the
 * database is the one the gallery can edit.
 */

export type IntegrationField = {
  key: string;
  label: string;
  hint: string;
  /** The environment variable this falls back to. */
  env: string;
  /**
   * True for anything that must never be shown again once saved. Secrets
   * come back to the browser masked, and are written to the audit log as
   * "set" or "cleared" — never as a value.
   */
  secret: boolean;
  /** Blank is a legitimate value for an optional field. */
  optional?: boolean;
  placeholder?: string;
};

export type IntegrationGroup = {
  id: "email" | "google";
  title: string;
  /** What the public site does once this group is complete. */
  effect: string;
  blurb: string;
  /** The keys that must all be present for the group to count as live. */
  required: string[];
  fields: IntegrationField[];
};

export const INTEGRATION_GROUPS: IntegrationGroup[] = [
  {
    id: "email",
    title: "Email delivery",
    effect:
      "Order confirmations, status updates and password resets are delivered. Until then they are written to the server log and stay queued.",
    blurb:
      "The gallery sends through Resend. Create an account, verify the domain messages will come from, then paste the API key here.",
    required: ["resendApiKey"],
    fields: [
      {
        key: "resendApiKey",
        label: "Resend API key",
        hint: "Begins re_. Shown once by Resend, so keep your own copy — this page will never show it back to you.",
        env: "RESEND_API_KEY",
        secret: true,
        placeholder: "re_…",
      },
      {
        key: "emailFrom",
        label: "From address",
        hint: 'Written as it should appear, for example Nepal Fine Art Gallery <orders@example.com>. The domain must be one Resend has verified, or every message is refused.',
        env: "EMAIL_FROM",
        secret: false,
        optional: true,
      },
    ],
  },
  {
    id: "google",
    title: "Sign in with Google",
    effect:
      'A "Continue with Google" button appears on the sign-in and create-account pages. With no credentials the button is simply not rendered, and email and password carry on working.',
    blurb:
      "Create an OAuth client of type Web application in the Google Cloud console, and register the redirect URI shown below against it exactly.",
    required: ["googleClientId", "googleClientSecret"],
    fields: [
      {
        key: "googleClientId",
        label: "Client ID",
        hint: "Ends .apps.googleusercontent.com. Not secret — it is sent to the browser during sign-in.",
        env: "GOOGLE_CLIENT_ID",
        secret: false,
        placeholder: "…apps.googleusercontent.com",
      },
      {
        key: "googleClientSecret",
        label: "Client secret",
        hint: "Google shows this once when the client is created.",
        env: "GOOGLE_CLIENT_SECRET",
        secret: true,
        placeholder: "GOCSPX-…",
      },
    ],
  },
];

export const INTEGRATION_FIELDS: IntegrationField[] = INTEGRATION_GROUPS.flatMap(
  (group) => group.fields,
);

export function integrationField(key: string): IntegrationField | undefined {
  return INTEGRATION_FIELDS.find((field) => field.key === key);
}

/** Where a stored value lives in the Setting collection. */
export function integrationSettingKey(key: string): string {
  return `integration:${key}`;
}

/**
 * What a saved value looks like once it comes back.
 *
 * A secret is never returned in full, so the form shows a mask and the
 * administrator can see THAT a key is set without the page becoming a
 * place to read one.
 */
export function maskSecret(value: string): string {
  const visible = value.slice(-4);
  return value.length <= 4 ? "••••" : `••••••••${visible}`;
}
