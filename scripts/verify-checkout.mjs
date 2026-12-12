import "dotenv/config";
import mongoose from "mongoose";

/**
 * Proves the checkout guarantees against a live database.
 *
 * Complements `verify-integrity.mjs`, which proves the index-level rules.
 * This covers the behaviour that only appears once an order exists:
 *
 *   1. A placed order holds its stock — the reservation stays live and
 *      carries the order id, and the artwork stays off the market.
 *   2. The money on the order adds up and is matched by one payment row.
 *   3. The expiry sweep clears an abandoned hold and frees its artwork.
 *   4. The sweep leaves an ORDERED hold alone even when its timer ran out
 *      an hour ago. Without that rule a buyer paying by bank transfer loses
 *      the painting while they are standing at the counter.
 *
 * The sweep is exercised through the real cron endpoint rather than by
 * importing the module, so what is tested is the path the scheduler takes.
 * That needs the app running and CRON_SECRET set:
 *
 *   npm run dev
 *   npm run verify:checkout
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
const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";
const CRON_SECRET = process.env.CRON_SECRET;

const client = await mongoose.connect(URI);
const db = client.connection.db;

let failures = 0;

function check(ok, label, detail = "") {
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${label}`);
  if (detail) console.log(`        ${detail}`);
  if (!ok) failures += 1;
}

function skip(why) {
  console.log(`  skip  ${why}`);
}

console.log("\nCheckout guarantees\n");

// --- A placed order holds its stock ---------------------------------------
const order = await db
  .collection("orders")
  .findOne({}, { sort: { placedAt: -1 } });

if (!order) {
  skip("no orders in this database — place one through the site first");
} else {
  console.log(`  (newest order: ${order.orderNo})`);

  const holds = await db
    .collection("reservations")
    .find({ order: order._id })
    .toArray();

  check(
    holds.length === order.items.length,
    "every order line has a reservation behind it",
    `${holds.length} holds for ${order.items.length} lines`,
  );

  check(
    holds.length > 0 &&
      holds.every((h) => h.status === "ACTIVE" || h.status === "CONFIRMED"),
    "those holds are still live",
    holds.map((h) => h.status).join(", "),
  );

  const artworks = await db
    .collection("artworks")
    .find({ _id: { $in: holds.map((h) => h.artwork) } })
    .toArray();

  check(
    artworks.length > 0 &&
      artworks.every((a) => a.status === "RESERVED" || a.status === "SOLD"),
    "the artworks are off the market",
    artworks.map((a) => `${a.slugEn}=${a.status}`).join(", "),
  );

  check(
    typeof order.trackingTokenHash === "string" &&
      order.trackingTokenHash.length === 64,
    "the tracking token is stored hashed, never in the clear",
  );

  check(
    order.subtotalNpr + order.shippingNpr === order.totalNpr,
    "the arithmetic on the order adds up",
    `${order.subtotalNpr} + ${order.shippingNpr} = ${order.totalNpr}`,
  );

  const lineSum = order.items.reduce(
    (sum, i) => sum + i.unitPriceNpr * (i.quantity ?? 1),
    0,
  );
  check(
    lineSum === order.subtotalNpr,
    "the subtotal is the sum of the lines",
    `${lineSum} vs ${order.subtotalNpr}`,
  );

  const payments = await db
    .collection("payments")
    .find({ order: order._id })
    .toArray();

  check(payments.length === 1, "exactly one initial payment row", `${payments.length}`);
  check(
    payments[0]?.amountNpr === order.totalNpr,
    "the payment is for the order total",
  );
}

// --- The sweep -------------------------------------------------------------
const spare = await db
  .collection("artworks")
  .findOne({ status: "AVAILABLE", deletedAt: null });

if (!CRON_SECRET) {
  skip("CRON_SECRET is not set — cannot exercise the sweep endpoint");
} else if (!spare) {
  skip("no AVAILABLE artwork to test the sweep with");
} else {
  const past = new Date(Date.now() - 60 * 60 * 1000);

  // An abandoned hold: expired, with no order behind it.
  const { insertedId } = await db.collection("reservations").insertOne({
    artwork: spare._id,
    variantId: null,
    cartId: "verify-checkout-scratch",
    quantity: 1,
    status: "ACTIVE",
    expiresAt: past,
    order: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await db
    .collection("artworks")
    .updateOne({ _id: spare._id }, { $set: { status: "RESERVED" } });

  // Expire every ordered hold too, so the sweep is given every chance to get
  // this wrong. Their original expiry is restored at the end.
  const orderedHolds = await db
    .collection("reservations")
    .find({ status: "ACTIVE", order: { $ne: null } })
    .toArray();

  if (orderedHolds.length > 0) {
    await db
      .collection("reservations")
      .updateMany(
        { _id: { $in: orderedHolds.map((h) => h._id) } },
        { $set: { expiresAt: past } },
      );
  }

  let swept = null;
  try {
    const response = await fetch(`${BASE}/api/cron/sweep`, {
      headers: { authorization: `Bearer ${CRON_SECRET}` },
    });
    swept = response.ok ? await response.json() : null;
    check(response.ok, "the sweep endpoint accepts the cron secret", `HTTP ${response.status}`);
  } catch (error) {
    check(false, "the sweep endpoint is reachable", String(error));
  }

  if (swept) {
    const scratch = await db.collection("reservations").findOne({ _id: insertedId });
    check(scratch?.status === "EXPIRED", "an abandoned hold is swept", scratch?.status);

    const freed = await db.collection("artworks").findOne({ _id: spare._id });
    check(
      freed?.status === "AVAILABLE",
      "and its artwork returns to the market",
      freed?.status,
    );

    if (orderedHolds.length > 0) {
      const after = await db
        .collection("reservations")
        .find({ _id: { $in: orderedHolds.map((h) => h._id) } })
        .toArray();

      check(
        after.every((h) => h.status === "ACTIVE"),
        "an ordered hold survives the sweep even when long expired",
        after.map((h) => h.status).join(", "),
      );
    } else {
      skip("no ordered holds to test survival with");
    }

    console.log(`        (the sweep released ${swept.released})`);
  }

  // Put everything back the way it was found.
  await db.collection("reservations").deleteOne({ _id: insertedId });
  for (const hold of orderedHolds) {
    await db
      .collection("reservations")
      .updateOne({ _id: hold._id }, { $set: { expiresAt: hold.expiresAt } });
  }
}

console.log(
  failures === 0
    ? "\nAll checkout guarantees hold.\n"
    : `\n${failures} guarantee(s) FAILED.\n`,
);

await mongoose.disconnect();
process.exit(failures === 0 ? 0 : 1);
