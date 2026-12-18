/**
 * The order action, against a real MongoDB.
 *
 * `npm test` covers the pure logic — zones, totals, state transitions. This
 * covers the thing none of that can: what `placeOrder` actually writes, and
 * what it refuses to write, when a database is underneath it.
 *
 * It is separate from `npm test` on purpose. The unit suite must stay
 * runnable with nothing but node_modules; this one needs a server, so it is
 * `npm run test:integration` and a step of its own in CI.
 *
 * WHAT IT PROTECTS. Everything here is a rule from proposal section 10.5
 * that only exists once an order and a reservation are both real:
 *
 *   - money is computed from the catalogue, never from the request;
 *   - the reservation is the authority on what is being bought;
 *   - a placed order keeps its hold, so the sweep cannot take the painting
 *     back while the buyer is waiting for the courier;
 *   - one payment row per order, however many times the button is pressed;
 *   - one confirmation email per order, for the same reason.
 *
 * ON ITS OWN DATABASE. It empties collections between tests and drops the
 * database at the end, so it refuses to run against one whose name does not
 * say `test`. Point it elsewhere with TEST_MONGODB_URI.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
// Type-only, so it is erased and cannot drag the module in above the
// environment line below.
import type { Types } from "mongoose";
import type { CheckoutInput } from "@/lib/orders/checkout";

const URI =
  process.env.TEST_MONGODB_URI ??
  "mongodb://127.0.0.1:27017/nepal_fine_art_test";

const dbName = URI.split("/").pop()?.split("?")[0] ?? "";
if (!/test/i.test(dbName)) {
  throw new Error(
    `Refusing to run: "${dbName}" does not look like a test database. ` +
      "This suite empties collections and drops the database. Set " +
      "TEST_MONGODB_URI to one whose name contains 'test'.",
  );
}

/**
 * Set before the first import of anything that touches the database.
 *
 * `db/mongoose.ts` reads MONGODB_URI at module load, which is right for the
 * app — a missing variable should stop it at boot rather than at the first
 * query — and is why the imports below are dynamic. A static `import` would
 * be hoisted above this line and connect to whatever .env.local names, which
 * is the developer's own catalogue.
 */
process.env.MONGODB_URI = URI;

// `server-only` throws unless the react-server condition is on, so this runs
// under `node --conditions=react-server`. See the npm script.
const { connectDb, mongoose, Artist, Artwork, Order, Payment, Reservation } =
  await import("@/lib/db");
const { EmailOutbox } = await import("@/lib/db/models/email");
const { placeOrder } = await import("@/lib/orders/checkout");
const { quoteShipping } = await import("@/lib/shipping/nepal");

const CART = "cart-integration-0001";

/** An address that passes every validator, so each test can change the one
 *  field it is about and leave the rest alone. */
function address(overrides: Record<string, unknown> = {}): CheckoutInput {
  return {
    cartId: CART,
    locale: "en",
    fullName: "Sita Rai",
    email: "sita@example.com",
    phone: "9801234567",
    line1: "12 Jhamsikhel Marg",
    municipality: "Lalitpur",
    district: "Lalitpur",
    province: "P3",
    paymentMethod: "CASH_ON_DELIVERY",
    ...overrides,
  } as CheckoutInput;
}

let artistId: string;

async function makeArtwork(
  priceNpr: number | null,
  extra: Record<string, unknown> = {},
) {
  const n = Math.random().toString(36).slice(2, 10);
  return Artwork.create({
    slugEn: `test-piece-${n}`,
    slugNe: `test-piece-ne-${n}`,
    titleEn: "A test piece",
    titleNe: "परीक्षण कलाकृति",
    artist: artistId,
    status: "AVAILABLE",
    priceNpr,
    publishedAt: new Date(),
    ...extra,
  });
}

/** A live hold, as `reserveArtwork` would have left it. */
async function hold(artworkId: Types.ObjectId, minutes = 15) {
  return Reservation.create({
    artwork: artworkId,
    cartId: CART,
    status: "ACTIVE",
    expiresAt: new Date(Date.now() + minutes * 60_000),
  });
}

before(async () => {
  await connectDb();
  const artist = await Artist.create({
    slug: `test-artist-${Date.now()}`,
    nameEn: "Test Artist",
  });
  artistId = String(artist._id);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

beforeEach(async () => {
  await Promise.all([
    Artwork.deleteMany({}),
    Reservation.deleteMany({}),
    Order.deleteMany({}),
    Payment.deleteMany({}),
    EmailOutbox.deleteMany({}),
  ]);
});

describe("placeOrder", () => {
  it("prices the order from the catalogue, not from the request", async () => {
    const art = await makeArtwork(120_000);
    await hold(art._id);

    // A client edited to send its own totals. The schema has nowhere to put
    // them, which is the point: they cannot arrive.
    const result = await placeOrder(
      address({ subtotalNpr: 1, totalNpr: 1, shippingNpr: 0 }),
      { user: null },
    );

    assert.ok(result.ok, "the order was refused");

    const order = await Order.findOne({ orderNo: result.orderNo }).lean();
    assert.ok(order);

    const shipping = quoteShipping("Lalitpur", 1, 120_000);
    assert.equal(order.subtotalNpr, 120_000);
    assert.equal(order.shippingNpr, shipping.amountNpr);
    assert.equal(order.totalNpr, 120_000 + shipping.amountNpr);
    assert.equal(result.totalNpr, order.totalNpr);
  });

  it("builds the lines from the holds, not from anything the caller sends", async () => {
    const [a, b] = await Promise.all([
      makeArtwork(80_000),
      makeArtwork(45_000),
    ]);
    await Promise.all([hold(a._id), hold(b._id)]);

    // A third piece exists and is available, but this cart never reserved it.
    // It must not appear on the order however the request is shaped.
    const unheld = await makeArtwork(999_000);

    const result = await placeOrder(address(), { user: null });
    assert.ok(result.ok, "the order was refused");

    const order = await Order.findOne({ orderNo: result.orderNo }).lean();
    assert.equal(order?.items.length, 2);
    assert.equal(order?.subtotalNpr, 125_000);
    assert.ok(
      !order?.items.some((i) => String(i.artwork) === String(unheld._id)),
      "an unreserved piece reached the order",
    );
  });

  it("keeps the hold and attaches it to the order", async () => {
    const art = await makeArtwork(60_000);
    const held = await hold(art._id);

    const result = await placeOrder(address(), { user: null });
    assert.ok(result.ok, "the order was refused");

    const reloaded = await Reservation.findById(held._id).lean();
    // ACTIVE, not CONFIRMED: the piece is not sold until the money arrives.
    // `order` being set is what makes the expiry sweep leave it alone.
    assert.equal(reloaded?.status, "ACTIVE");
    assert.ok(reloaded?.order, "the hold was not attached to the order");
  });

  it("opens exactly one payment row, keyed to the order", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id);

    const result = await placeOrder(address(), { user: null });
    assert.ok(result.ok, "the order was refused");

    const order = await Order.findOne({ orderNo: result.orderNo }).lean();
    const payments = await Payment.find({ order: order?._id }).lean();

    assert.equal(payments.length, 1);
    assert.equal(payments[0].status, "PENDING");
    assert.equal(payments[0].amountNpr, order?.totalNpr);
    assert.equal(payments[0].idempotencyKey, `order:${order?._id}:initial`);
  });

  it("queues one confirmation, with a dedupe key derived from the order", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id);

    const result = await placeOrder(address(), { user: null });
    assert.ok(result.ok, "the order was refused");

    const order = await Order.findOne({ orderNo: result.orderNo }).lean();
    const queued = await EmailOutbox.find({ template: "ORDER_PLACED" }).lean();

    assert.equal(queued.length, 1);
    assert.equal(queued[0].dedupeKey, `order-placed:${order?._id}`);
    assert.equal(queued[0].to, "sita@example.com");
  });

  it("does not place a second order for a second press", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id);

    const first = await placeOrder(address(), { user: null });
    const second = await placeOrder(address(), { user: null });

    assert.ok(first.ok, "the first order was refused");
    assert.ok(!second.ok, "a second order was placed from one cart");
    // The hold now carries an order, so there is nothing left for this cart
    // to buy. That is reported as a lapsed hold, which is the message that
    // sends the buyer back to the cart to look.
    assert.equal(second.expired, true);
    assert.equal(await Order.countDocuments({}), 1);
    assert.equal(await Payment.countDocuments({}), 1);
  });

  it("refuses a lapsed hold, and writes nothing", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id, -1);

    const result = await placeOrder(address(), { user: null });

    assert.ok(!result.ok, "a lapsed hold was allowed to buy");
    assert.equal(result.expired, true);
    assert.equal(await Order.countDocuments({}), 0);
    assert.equal(await Payment.countDocuments({}), 0);
    assert.equal(await EmailOutbox.countDocuments({}), 0);
  });

  it("refuses a piece that has gone on loan under the buyer", async () => {
    const art = await makeArtwork(60_000, { physicalLocation: "ON_LOAN" });
    await hold(art._id);

    const result = await placeOrder(address(), { user: null });

    assert.ok(!result.ok, "a piece out on loan was sold");
    assert.equal(await Order.countDocuments({}), 0);
  });

  it("refuses a piece that has become price on request", async () => {
    const art = await makeArtwork(null);
    await hold(art._id);

    const result = await placeOrder(address(), { user: null });

    assert.ok(!result.ok, "a piece with no price was sold");
    assert.equal(await Order.countDocuments({}), 0);
  });

  it("refuses a district that is not in the province sent with it", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id);

    // Jhapa is P1. Claiming P3 for it is how a buyer outside the valley
    // would try to be charged the valley rate.
    const result = await placeOrder(address({ district: "Jhapa" }), {
      user: null,
    });

    assert.ok(!result.ok, "a district was accepted in the wrong province");
    assert.ok(
      result.fieldErrors?.district,
      "the error was not reported against the district field",
    );
    assert.equal(await Order.countDocuments({}), 0);
  });

  it("refuses a filled honeypot without saying why", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id);

    const result = await placeOrder(address({ website: "https://spam" }), {
      user: null,
    });

    assert.ok(!result.ok, "the honeypot let a bot through");
    assert.equal(
      result.fieldErrors,
      undefined,
      "a bot was told which field gave it away",
    );
    assert.equal(await Order.countDocuments({}), 0);
  });

  it("attaches a signed-in buyer, and still writes the address given", async () => {
    const art = await makeArtwork(60_000);
    await hold(art._id);

    const userId = new mongoose.Types.ObjectId();
    const result = await placeOrder(
      address({ email: "someone-else@example.com" }),
      {
        user: {
          id: String(userId),
          email: "account@example.com",
          name: "Sita Rai",
          role: "CUSTOMER",
        },
      },
    );

    assert.ok(result.ok, "the order was refused");
    const order = await Order.findOne({ orderNo: result.orderNo }).lean();
    assert.equal(String(order?.user), String(userId));
    // The confirmation goes where checkout said, not to the account: the two
    // are allowed to differ, and the buyer chose one of them just now.
    assert.equal(order?.guestEmail, "someone-else@example.com");
  });
});
