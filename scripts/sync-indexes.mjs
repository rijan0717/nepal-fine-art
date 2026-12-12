import "dotenv/config";
import mongoose from "mongoose";

/**
 * Creates the indexes that enforce proposal section 10.5.
 *
 * Mongoose builds indexes automatically in development, but that is a
 * convenience, not a guarantee — it is off in production and it happens
 * lazily. These are the constraints that stop an original being sold twice,
 * so they are created explicitly and the script reports what exists.
 *
 * Idempotent: creating an index that already exists is a no-op.
 */

// No fallback: this script creates indexes, so pointing it at the wrong
// database by default would write into someone else's data.
const URI = process.env.MONGODB_URI;
if (!URI) {
  console.error(
    "MONGODB_URI is not set. Add it to .env.local, e.g. mongodb://127.0.0.1:27017/nepal_fine_art",
  );
  process.exit(1);
}

const client = await mongoose.connect(URI);
const db = client.connection.db;

const INDEXES = [
  {
    collection: "reservations",
    keys: { artwork: 1 },
    options: {
      unique: true,
      partialFilterExpression: { status: "ACTIVE", variantId: null },
      name: "one_active_reservation_per_original",
    },
    why: "At most one ACTIVE hold per original — the double-sale guard",
  },
  {
    collection: "emailoutboxes",
    keys: { dedupeKey: 1 },
    options: {
      unique: true,
      partialFilterExpression: { dedupeKey: { $type: "string" } },
      name: "email_dedupe_key",
    },
    why: "A replayed action cannot send a second confirmation",
  },
  {
    collection: "emailoutboxes",
    keys: { status: 1, sendAfter: 1 },
    options: { name: "email_due" },
    why: "The worker claims the oldest due message",
  },
  {
    collection: "ratelimits",
    keys: { expiresAt: 1 },
    options: { expireAfterSeconds: 0, name: "rate_limit_ttl" },
    why: "MongoDB removes spent rate-limit counters itself",
  },
  {
    collection: "payments",
    keys: { idempotencyKey: 1 },
    options: { unique: true, name: "payment_idempotency_key" },
    why: "A duplicate gateway callback is a no-op, not a second charge",
  },
  {
    collection: "orders",
    keys: { orderNo: 1 },
    options: { unique: true, name: "order_no_unique" },
    why: "Order numbers are unique",
  },
  {
    collection: "artworks",
    keys: { slugEn: 1 },
    options: { unique: true, name: "artwork_slug_en" },
    why: "One artwork per English slug",
  },
  {
    collection: "artworks",
    keys: { slugNe: 1 },
    options: { unique: true, name: "artwork_slug_ne" },
    why: "One artwork per Nepali slug",
  },
  {
    collection: "users",
    keys: { email: 1 },
    options: { unique: true, name: "user_email_unique" },
    why: "One account per email",
  },
  {
    collection: "waitlists",
    keys: { email: 1, artwork: 1, theme: 1 },
    options: { unique: true, name: "waitlist_unique_signup" },
    why: "Signing up twice for the same thing is a no-op",
  },
  {
    collection: "sessions",
    keys: { expiresAt: 1 },
    options: { expireAfterSeconds: 0, name: "session_ttl" },
    why: "MongoDB removes expired sessions itself",
  },
];

/**
 * Document-level validation for the rules a CHECK constraint used to carry.
 *
 * `moderate` rather than `strict`: existing documents that do not match are
 * left alone, so adding a rule later cannot make old records unwritable.
 */
const VALIDATORS = [
  {
    collection: "artworks",
    schema: {
      $jsonSchema: {
        bsonType: "object",
        properties: {
          quantity: { bsonType: ["int", "long", "double"], minimum: 0 },
          priceNpr: { bsonType: ["double", "int", "long", "null"], minimum: 0 },
        },
      },
      // An original is one of a kind.
      $expr: {
        $cond: [
          { $eq: ["$type", "ORIGINAL"] },
          { $eq: ["$quantity", 1] },
          true,
        ],
      },
    },
    why: "Originals forced to quantity 1; money never negative",
  },
];

console.log("Syncing indexes on", URI, "\n");

for (const ix of INDEXES) {
  try {
    const name = await db.collection(ix.collection).createIndex(ix.keys, ix.options);
    console.log(`  ok    ${ix.collection}.${name}`);
    console.log(`        ${ix.why}`);
  } catch (error) {
    console.log(`  FAIL  ${ix.collection}.${ix.options.name}: ${error.message}`);
    process.exitCode = 1;
  }
}

console.log("");

for (const v of VALIDATORS) {
  try {
    await db.command({
      collMod: v.collection,
      validator: v.schema,
      validationLevel: "moderate",
      validationAction: "error",
    });
    console.log(`  ok    ${v.collection} validator`);
    console.log(`        ${v.why}`);
  } catch (error) {
    console.log(`  FAIL  ${v.collection} validator: ${error.message}`);
    process.exitCode = 1;
  }
}

console.log("");
await mongoose.disconnect();
