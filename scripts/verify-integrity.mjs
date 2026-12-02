import "dotenv/config";
import pg from "pg";

/**
 * Proves the section 10.5 guarantees actually hold at the database level.
 *
 * Each case attempts something that must be impossible. A PASS means the
 * database REFUSED the write. This is deliberately not a unit test of
 * application code — the point is that these hold even when application code
 * is bypassed entirely.
 */

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

let failures = 0;

async function mustFail(name, sql, params = []) {
  try {
    await client.query("BEGIN");
    await client.query(sql, params);
    await client.query("ROLLBACK");
    console.log(`  FAIL  ${name} — the database ALLOWED this`);
    failures += 1;
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    console.log(`  PASS  ${name} — refused`);
  }
}

async function mustSucceed(name, sql, params = []) {
  try {
    await client.query("BEGIN");
    await client.query(sql, params);
    await client.query("ROLLBACK");
    console.log(`  PASS  ${name} — allowed`);
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    console.log(`  FAIL  ${name} — unexpectedly refused: ${e.message}`);
    failures += 1;
  }
}

const { rows } = await client.query(
  `SELECT id FROM "Artwork" WHERE "type" = 'ORIGINAL' LIMIT 1`,
);
if (!rows.length) {
  console.error("No artworks found. Run `npm run db:seed` first.");
  process.exit(1);
}
const artworkId = rows[0].id;

console.log("\nInventory integrity (proposal section 10.5)\n");

await mustFail(
  "An original cannot have quantity 2",
  `UPDATE "Artwork" SET "quantity" = 2 WHERE id = $1`,
  [artworkId],
);

await mustFail(
  "Quantity cannot be negative",
  `UPDATE "Artwork" SET "quantity" = -1 WHERE id = $1`,
  [artworkId],
);

await mustFail(
  "Price cannot be negative",
  `UPDATE "Artwork" SET "priceNpr" = -5 WHERE id = $1`,
  [artworkId],
);

await mustSucceed(
  "Price may be NULL, meaning price on request",
  `UPDATE "Artwork" SET "priceNpr" = NULL WHERE id = $1`,
  [artworkId],
);

// The headline guarantee: two concurrent checkouts for the same painting.
await mustFail(
  "Two ACTIVE reservations on the same original",
  `INSERT INTO "Reservation" (id, "artworkId", "cartId", quantity, status, "expiresAt", "createdAt", "updatedAt")
   VALUES ('res_a', $1, 'cart_a', 1, 'ACTIVE', now() + interval '15 minutes', now(), now()),
          ('res_b', $1, 'cart_b', 1, 'ACTIVE', now() + interval '15 minutes', now(), now())`,
  [artworkId],
);

await mustSucceed(
  "A second reservation is fine once the first EXPIRED",
  `INSERT INTO "Reservation" (id, "artworkId", "cartId", quantity, status, "expiresAt", "createdAt", "updatedAt")
   VALUES ('res_c', $1, 'cart_c', 1, 'EXPIRED', now(), now(), now()),
          ('res_d', $1, 'cart_d', 1, 'ACTIVE', now() + interval '15 minutes', now(), now())`,
  [artworkId],
);

await mustFail(
  "An order with neither a user nor a guest email",
  `INSERT INTO "Order" (id, "orderNo", status, "paymentStatus", locale, "placedAt", "updatedAt")
   VALUES ('ord_x', 'NFA-TEST-1', 'PLACED', 'PENDING', 'EN', now(), now())`,
);

await mustFail(
  "A payment of zero",
  `INSERT INTO "Order" (id, "orderNo", "guestEmail", status, "paymentStatus", locale, "placedAt", "updatedAt")
     VALUES ('ord_y', 'NFA-TEST-2', 'a@b.test', 'PLACED', 'PENDING', 'EN', now(), now());
   INSERT INTO "Payment" (id, "orderId", method, status, "amountNpr", "idempotencyKey", "createdAt", "updatedAt")
     VALUES ('pay_y', 'ord_y', 'KHALTI', 'PENDING', 0, 'idem-1', now(), now())`,
);

await mustFail(
  "Two payments sharing one idempotency key (a duplicate callback)",
  `INSERT INTO "Order" (id, "orderNo", "guestEmail", status, "paymentStatus", locale, "placedAt", "updatedAt")
     VALUES ('ord_z', 'NFA-TEST-3', 'a@b.test', 'PLACED', 'PENDING', 'EN', now(), now());
   INSERT INTO "Payment" (id, "orderId", method, status, "amountNpr", "idempotencyKey", "createdAt", "updatedAt")
     VALUES ('pay_z1', 'ord_z', 'KHALTI', 'PENDING', 100, 'idem-dup', now(), now()),
            ('pay_z2', 'ord_z', 'KHALTI', 'CONFIRMED', 100, 'idem-dup', now(), now())`,
);

console.log(
  failures === 0
    ? "\nAll integrity guarantees hold.\n"
    : `\n${failures} guarantee(s) NOT enforced.\n`,
);

await client.end();
process.exit(failures === 0 ? 0 : 1);
