import "dotenv/config";
import mongoose from "mongoose";

/**
 * Proves the section 10.5 guarantees actually hold.
 *
 * This is not a unit test of application code. Every case here goes straight
 * at the database, so a pass means the guarantee survives even when the
 * application is bypassed entirely — a bulk import, a future mobile client,
 * someone at a mongosh prompt.
 *
 * The headline case is the concurrency one: twenty simultaneous attempts to
 * reserve the same painting, asserting that exactly one succeeds.
 */

// No fallback: this script writes test documents, so a default URI would put
// them in whichever database the string happened to name.
const URI = process.env.MONGODB_URI;
if (!URI) {
  console.error(
    "MONGODB_URI is not set. Add it to .env.local, e.g. mongodb://127.0.0.1:27017/nepal_fine_art",
  );
  process.exit(1);
}

const client = await mongoose.connect(URI);
const db = client.connection.db;

let failures = 0;
const pass = (name, detail = "") => console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ""}`);
const fail = (name, detail = "") => {
  console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  failures += 1;
};

async function mustReject(name, fn) {
  try {
    await fn();
    fail(name, "the database ALLOWED this");
  } catch {
    pass(name, "refused");
  }
}

const artwork = await db
  .collection("artworks")
  .findOne({ type: "ORIGINAL", status: { $ne: "SOLD" } });

if (!artwork) {
  console.error("No artworks found. Run `npm run db:seed` first.");
  process.exit(1);
}

// Clean up anything left by a previous run.
await db.collection("reservations").deleteMany({ cartId: /^verify_/ });

console.log("\nInventory integrity (proposal section 10.5)\n");

// ---------------------------------------------------------------------------
// The headline guarantee: concurrent checkouts for the same painting.
// ---------------------------------------------------------------------------
{
  const name = "Twenty concurrent reservations on one original";

  await db.collection("artworks").updateOne(
    { _id: artwork._id },
    { $set: { status: "AVAILABLE" } },
  );
  await db.collection("reservations").deleteMany({ artwork: artwork._id });

  const attempts = Array.from({ length: 20 }, (_, i) =>
    db
      .collection("reservations")
      .insertOne({
        artwork: artwork._id,
        variantId: null,
        cartId: `verify_cart_${i}`,
        quantity: 1,
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 900_000),
        order: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .then(() => "won")
      .catch((e) => (e.code === 11000 ? "lost" : `error:${e.code}`)),
  );

  const results = await Promise.all(attempts);
  const won = results.filter((r) => r === "won").length;
  const lost = results.filter((r) => r === "lost").length;
  const errored = results.filter((r) => r.startsWith("error")).length;

  if (won === 1 && lost === 19 && errored === 0) {
    pass(name, `exactly 1 won, ${lost} refused with E11000`);
  } else {
    fail(name, `${won} won, ${lost} refused, ${errored} errored`);
  }
}

// ---------------------------------------------------------------------------
// Expired holds do not block a genuine buyer.
// ---------------------------------------------------------------------------
{
  const name = "A new hold is allowed once the previous one EXPIRED";
  await db
    .collection("reservations")
    .updateMany({ artwork: artwork._id }, { $set: { status: "EXPIRED" } });

  try {
    await db.collection("reservations").insertOne({
      artwork: artwork._id,
      variantId: null,
      cartId: "verify_cart_after_expiry",
      quantity: 1,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 900_000),
      order: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    pass(name, "allowed");
  } catch (e) {
    fail(name, e.message);
  }
}

// ---------------------------------------------------------------------------
// Atomic compare-and-set: only one caller can claim an AVAILABLE artwork.
// ---------------------------------------------------------------------------
{
  const name = "Concurrent status claims — only one flips AVAILABLE to RESERVED";
  await db
    .collection("artworks")
    .updateOne({ _id: artwork._id }, { $set: { status: "AVAILABLE" } });

  const claims = Array.from({ length: 10 }, () =>
    db
      .collection("artworks")
      .findOneAndUpdate(
        { _id: artwork._id, status: "AVAILABLE" },
        { $set: { status: "RESERVED" } },
      )
      .then((r) => (r ? "claimed" : "missed")),
  );

  const results = await Promise.all(claims);
  const claimed = results.filter((r) => r === "claimed").length;
  if (claimed === 1) {
    pass(name, `exactly 1 claimed, ${results.length - 1} missed`);
  } else {
    fail(name, `${claimed} claimed`);
  }
}

// ---------------------------------------------------------------------------
// Schema validation
// ---------------------------------------------------------------------------
await mustReject("An original cannot have quantity 2", () =>
  db
    .collection("artworks")
    .updateOne({ _id: artwork._id }, { $set: { quantity: 2 } }),
);

await mustReject("Quantity cannot be negative", () =>
  db
    .collection("artworks")
    .updateOne({ _id: artwork._id }, { $set: { quantity: -1 } }),
);

await mustReject("Price cannot be negative", () =>
  db
    .collection("artworks")
    .updateOne({ _id: artwork._id }, { $set: { priceNpr: -5 } }),
);

// ---------------------------------------------------------------------------
// Payment idempotency: a duplicate callback must not become a second charge.
// ---------------------------------------------------------------------------
{
  const name = "Two payments sharing one idempotency key";
  await db.collection("payments").deleteMany({ idempotencyKey: "verify_dup" });

  const base = {
    order: new mongoose.Types.ObjectId(),
    method: "KHALTI",
    status: "PENDING",
    amountNpr: 100,
    idempotencyKey: "verify_dup",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await db.collection("payments").insertOne({ ...base });
  await mustReject(name, () =>
    db.collection("payments").insertOne({ ...base, status: "CONFIRMED" }),
  );
  await db.collection("payments").deleteMany({ idempotencyKey: "verify_dup" });
}

// ---------------------------------------------------------------------------
// Tidy up so the dev database is left usable.
// ---------------------------------------------------------------------------
await db.collection("reservations").deleteMany({ cartId: /^verify_/ });
await db
  .collection("artworks")
  .updateOne({ _id: artwork._id }, { $set: { status: "AVAILABLE", quantity: 1 } });

console.log(
  failures === 0
    ? "\nAll integrity guarantees hold.\n"
    : `\n${failures} guarantee(s) NOT enforced.\n`,
);

await mongoose.disconnect();
process.exit(failures === 0 ? 0 : 1);
