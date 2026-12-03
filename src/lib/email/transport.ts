import "server-only";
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
 */

export type SendResult =
  | { ok: true; id?: string }
  | { ok: false; error: string; retryable: boolean };

export type Transport = {
  name: string;
  send(to: string, message: RenderedEmail): Promise<SendResult>;
};

function from(): string {
  return process.env.EMAIL_FROM ?? "Nepal Fine Art Gallery <onboarding@resend.dev>";
}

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
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      return { ok: false, error: "RESEND_API_KEY is not set", retryable: false };
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: from(),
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

export function getTransport(): Transport {
  switch (process.env.EMAIL_TRANSPORT) {
    case "resend":
      return resendTransport;
    case "log":
    case undefined:
    case "":
      return logTransport;
    default:
      // An unrecognised name is a typo in the environment. Falling back to
      // the log transport is safer than throwing inside the worker, but it
      // must be loud.
      console.warn(
        `[email] unknown EMAIL_TRANSPORT ${JSON.stringify(process.env.EMAIL_TRANSPORT)}; falling back to the log transport`,
      );
      return logTransport;
  }
}

/** For the admin dashboard: whether real mail is going anywhere. */
export function describeTransport(): { name: string; delivers: boolean } {
  const transport = getTransport();
  return {
    name: transport.name,
    delivers: transport.name !== "log" && Boolean(process.env.RESEND_API_KEY),
  };
}
