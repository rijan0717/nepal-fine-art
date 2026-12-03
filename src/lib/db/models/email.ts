import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Transactional email outbox — proposal section 10.5, rule 7.
 *
 * Mail is never sent inline from a request. The action that causes an email
 * writes a row here and returns; a worker sends it afterwards. Two failures
 * that the outbox pattern exists to prevent:
 *
 *   1. **An email for something that did not happen.** Send inline, before
 *      the write that follows it fails, and the buyer has a confirmation for
 *      an order that does not exist.
 *
 *   2. **No email for something that did.** The provider times out, the
 *      request has already committed, and nothing remembers to try again.
 *      Here a PENDING row simply stays PENDING until it is sent.
 *
 * The payload is the data the message needs, not the rendered text. Rendering
 * happens at send time so a template fix reaches mail that is still queued,
 * and so a queue dump is not full of duplicated prose.
 */

export const EMAIL_STATUSES = [
  "PENDING",
  "SENDING",
  "SENT",
  "FAILED",
  "ABANDONED",
] as const;

/** Every message the application can send. Adding one here without adding a
 *  template is a type error, which is the point. */
export const EMAIL_TEMPLATES = [
  "ORDER_PLACED",
  "ORDER_STATUS",
  "PASSWORD_RESET",
] as const;

const emailOutboxSchema = new Schema(
  {
    to: { type: String, required: true },
    template: { type: String, enum: EMAIL_TEMPLATES, required: true },
    locale: { type: String, enum: ["en", "ne"], default: "en" },

    /** Template data. Rendered at send time, not at enqueue time. */
    payload: { type: Schema.Types.Mixed, default: {} },

    status: { type: String, enum: EMAIL_STATUSES, default: "PENDING", index: true },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },

    /** Not before this moment. Carries the retry backoff. */
    sendAfter: { type: Date, default: Date.now },
    sentAt: { type: Date, default: null },

    /**
     * What makes enqueuing idempotent.
     *
     * `order-placed:<orderId>` inserted twice is refused by the unique index,
     * so a retried server action cannot send a second confirmation. Sparse,
     * because a message with no natural key (a password reset, which may
     * legitimately be requested again) simply omits it.
     */
    dedupeKey: { type: String, default: null },
  },
  { timestamps: true },
);

emailOutboxSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: "string" } },
    name: "email_dedupe_key",
  },
);

/** The worker's claim query: the oldest due message. */
emailOutboxSchema.index({ status: 1, sendAfter: 1 });

export type EmailOutboxDoc = InferSchemaType<typeof emailOutboxSchema>;

export const EmailOutbox: Model<EmailOutboxDoc> =
  (models.EmailOutbox as Model<EmailOutboxDoc>) ??
  model<EmailOutboxDoc>("EmailOutbox", emailOutboxSchema);
