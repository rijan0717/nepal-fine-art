import "server-only";
import { emailCredentials } from "@/lib/integrations/config";
import type { RenderedEmail } from "./templates";

/**
 * How a message actually leaves the building.
 *
 * Deliberately behind a one-method interface. The gallery has no email
 * provider yet, and picking one is a procurement decision rather than a
 * technical one — so the outbox, the templates and the worker can all be
 * finished and tested now, and the provider becomes a config change later.
 *
 * Nothing above this file knows which transport is in use.
 *
 * The credentials come from `integrations/config`, which reads what the
 * gallery entered on the admin screen and falls back to the environment.
 * That is why everything here is async now: choosing a transport involves
 * a database read, where it used to be a look at process.env.
 */

export type SendResult =
  | { ok: true; id?: string }
  | { ok: false; error: string; retryable: boolean };

export type Transport = {
  name: string;
  send(to: string, message: RenderedEmail): Promise<SendResult>;
};

const DEFAULT_FROM = "Nepal Fine Art Gallery <onboarding@resend.dev>";

/**
 * The default. Writes the message to the server log and reports success.
 *
 * This is what runs until a provider is configured, and it is why the
 * password reset link is reachable in development. It is allowed in
 * production too, but `describeTransport` reports it as unconfigured so the
 * admin can see that no mail is leaving.
 */
const logTransport: Transport = {
  name: "log",
  async send(to, message) {
    console.info(
      `[email:log] to=${to} subject=${JSON.stringify(message.subject)}\n${message.text}`,
    );
    return { ok: true };
  },
};

/**
 * Resend, over its documented HTTP API, so no SDK dependency is added for
 * one POST. Set EMAIL_TRANSPORT=resend and RESEND_API_KEY.
 *
 * A 4xx is permanent — a bad key or a malformed address will fail the same
 * way forever, and retrying it just burns the attempt budget. A 429 or 5xx
 * is the provider having a moment, so those are retried.
 */
const resendTransport: Transport = {
  name: "resend",
  async send(to, message) {
    const { apiKey, from } = await emailCredentials();
    if (!apiKey) {
      return {
        ok: false,
        // Not retryable: no amount of waiting will produce a key. The
        // message stays queued for the next run, when there may be one.
        error: "No Resend API key is set, under Keys and services.",
        retryable: false,
      };
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: from ?? DEFAULT_FROM,
          to: [to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });

      if (response.ok) {
        const body = (await response.json().catch(() => ({}))) as { id?: string };
        return { ok: true, id: body.id };
      }

      const detail = (await response.text().catch(() => "")).slice(0, 400);
      return {
        ok: false,
        error: `HTTP ${response.status} ${detail}`,
        retryable: response.status === 429 || response.status >= 500,
      };
    } catch (error) {
      // Network-level failure: almost always worth another go.
      return { ok: false, error: String(error), retryable: true };
    }
  },
};

/**
 * Which transport is in force.
 *
 * THE KEY DECIDES. There is no longer a variable naming a provider to
 * keep in step with the credential for it: a key entered under Keys and
 * services means mail is sent, and no key means it is logged. The pair of
 * settings that could disagree with each other is gone, and so is the
 * commonest way an outbox goes quiet — a provider named with no key, or a
 * key present with nothing selected.
 *
 * `EMAIL_TRANSPORT=log` is still honoured as an explicit override, which
 * is what a staging deployment wants: real credentials present, nothing
 * actually leaving the building.
 */
export async function getTransport(): Promise<Transport> {
  if (process.env.EMAIL_TRANSPORT === "log") return logTransport;

  const { apiKey } = await emailCredentials();
  return apiKey ? resendTransport : logTransport;
}

/** For the admin dashboard: whether real mail is going anywhere. */
export async function describeTransport(): Promise<{
  name: string;
  delivers: boolean;
  /** True when a key exists but sending is switched off on purpose. */
  suppressed: boolean;
}> {
  const { apiKey } = await emailCredentials();
  const suppressed = process.env.EMAIL_TRANSPORT === "log" && Boolean(apiKey);
  const transport = await getTransport();

  return {
    name: transport.name,
    delivers: transport.name === "resend",
    suppressed,
  };
}
