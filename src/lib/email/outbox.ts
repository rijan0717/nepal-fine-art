import "server-only";
import { connectDb, EmailOutbox } from "@/lib/db";
import type { Locale } from "@/i18n/routing";
import { renderEmail, type EmailPayloads, type EmailTemplate } from "./templates";
import { getTransport } from "./transport";
import { nextAttemptAt } from "./retry";

export { MAX_ATTEMPTS, MAX_RETRIES, nextAttemptAt, RETRY_MINUTES } from "./retry";

/**
 * The outbox: enqueue here, send later.
 *
 * `enqueueEmail` is the only way the application sends anything. It writes a
 * row and returns; it never waits on a provider, so a slow or broken mail
 * service cannot make checkout slow or broken.
 *
 * `processOutbox` is the worker half, driven by /api/cron/email.
 */

export type EnqueueResult = { queued: boolean; reason?: "DUPLICATE" | "NO_RECIPIENT" };

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}

/**
 * Queues a message.
 *
 * `dedupeKey` makes this safe to call twice. A server action that is retried
 * — by a double-click, or by Next replaying it — must not produce two
 * confirmations, and the unique index is what guarantees that rather than a
 * check-then-insert that races.
 *
 * Never throws. A confirmation that could not be queued is worth a log line,
 * not a failed order: the order is already written, and failing the action
 * at this point would tell the buyer their purchase did not happen.
 */
export async function enqueueEmail<K extends EmailTemplate>(options: {
  to: string;
  template: K;
  payload: EmailPayloads[K];
  locale: Locale;
  dedupeKey?: string;
}): Promise<EnqueueResult> {
  if (!options.to || !options.to.includes("@")) {
    return { queued: false, reason: "NO_RECIPIENT" };
  }

  try {
    await connectDb();
    await EmailOutbox.create({
      to: options.to.trim().toLowerCase(),
      template: options.template,
      payload: options.payload,
      locale: options.locale,
      dedupeKey: options.dedupeKey ?? null,
      status: "PENDING",
      sendAfter: new Date(),
    });
    return { queued: true };
  } catch (error) {
    if (isDuplicateKey(error)) return { queued: false, reason: "DUPLICATE" };
    console.error("[email] could not queue a message", error);
    return { queued: false };
  }
}

export type ProcessSummary = {
  claimed: number;
  sent: number;
  retrying: number;
  abandoned: number;
  transport: string;
};

/**
 * Sends what is due.
 *
 * Each message is claimed with a conditional update — status PENDING and
 * sendAfter in the past, flipped to SENDING in the filter — so two workers
 * running at once cannot both pick up the same row and send it twice. A
 * message whose attempts are spent becomes ABANDONED rather than retried
 * forever; it stays in the collection for someone to look at.
 */
export async function processOutbox(limit = 20): Promise<ProcessSummary> {
  await connectDb();

  const transport = await getTransport();
  const summary: ProcessSummary = {
    claimed: 0,
    sent: 0,
    retrying: 0,
    abandoned: 0,
    transport: transport.name,
  };

  for (let i = 0; i < limit; i += 1) {
    const claimed = await EmailOutbox.findOneAndUpdate(
      { status: "PENDING", sendAfter: { $lte: new Date() } },
      { $set: { status: "SENDING" }, $inc: { attempts: 1 } },
      { sort: { sendAfter: 1 }, returnDocument: "after" },
    );

    if (!claimed) break;
    summary.claimed += 1;

    let result;
    try {
      const message = renderEmail(
        claimed.template as EmailTemplate,
        // The payload was validated by the type parameter when it was
        // queued; by the time it comes back out of Mongo it is Mixed.
        claimed.payload as EmailPayloads[EmailTemplate],
        (claimed.locale ?? "en") as Locale,
      );
      result = await transport.send(claimed.to, message);
    } catch (error) {
      // A template that throws is a bug, not a provider problem. Retrying it
      // will throw again, so it is not retryable.
      result = { ok: false as const, error: String(error), retryable: false };
    }

    if (result.ok) {
      await EmailOutbox.updateOne(
        { _id: claimed._id },
        { $set: { status: "SENT", sentAt: new Date(), lastError: null } },
      );
      summary.sent += 1;
      continue;
    }

    const retryAt = result.retryable ? nextAttemptAt(claimed.attempts) : null;

    if (retryAt) {
      await EmailOutbox.updateOne(
        { _id: claimed._id },
        { $set: { status: "PENDING", sendAfter: retryAt, lastError: result.error } },
      );
      summary.retrying += 1;
    } else {
      await EmailOutbox.updateOne(
        { _id: claimed._id },
        { $set: { status: "ABANDONED", lastError: result.error } },
      );
      summary.abandoned += 1;
      console.error(
        `[email] abandoned ${claimed.template} to ${claimed.to} after ${claimed.attempts} attempt(s): ${result.error}`,
      );
    }
  }

  return summary;
}

/** Counts for the admin dashboard. */
export async function outboxHealth(): Promise<{
  pending: number;
  abandoned: number;
}> {
  await connectDb();
  const [pending, abandoned] = await Promise.all([
    EmailOutbox.countDocuments({ status: { $in: ["PENDING", "SENDING"] } }),
    EmailOutbox.countDocuments({ status: "ABANDONED" }),
  ]);
  return { pending, abandoned };
}
