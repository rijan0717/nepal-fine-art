import "server-only";
import { readIntegrationValues, resolveIntegration } from "./store";

/**
 * The resolved credentials, for the code that actually uses them.
 *
 * One read of the Setting collection per call, uncached — see the note in
 * `store.ts` on why these must not go through Next's cache. Both callers
 * are infrequent: the email worker runs once a minute, and the Google
 * routes run when somebody signs in.
 */

export type EmailCredentials = {
  apiKey: string | null;
  from: string | null;
};

export async function emailCredentials(): Promise<EmailCredentials> {
  const values = await readIntegrationValues();
  return {
    apiKey: resolveIntegration(values, "resendApiKey"),
    from: resolveIntegration(values, "emailFrom"),
  };
}

export type GoogleCredentials = {
  clientId: string;
  clientSecret: string;
} | null;

/** Null when Google sign-in is not set up, which is a valid deployment. */
export async function googleCredentials(): Promise<GoogleCredentials> {
  const values = await readIntegrationValues();
  const clientId = resolveIntegration(values, "googleClientId");
  const clientSecret = resolveIntegration(values, "googleClientSecret");
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}
