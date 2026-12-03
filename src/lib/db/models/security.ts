import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Rate limit counters.
 *
 * In the database rather than in a module-level Map so a limit survives a
 * restart and holds across instances. One document per (bucket, window): the
 * `_id` encodes both, which makes the increment a single upsert with no read
 * first and no race between two requests arriving at once.
 *
 * Rows delete themselves — `expiresAt` carries a TTL index, so nothing has to
 * remember to sweep them.
 */
const rateLimitSchema = new Schema(
  {
    _id: { type: String },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

rateLimitSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: "rate_limit_ttl" },
);

export type RateLimitDoc = InferSchemaType<typeof rateLimitSchema>;

export const RateLimit: Model<RateLimitDoc> =
  (models.RateLimit as Model<RateLimitDoc>) ??
  model<RateLimitDoc>("RateLimit", rateLimitSchema);
