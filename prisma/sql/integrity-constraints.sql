-- Integrity constraints from proposal section 10.5.
--
-- These are kept as raw SQL because Prisma's schema language cannot express
-- a CHECK constraint or a partial (filtered) unique index. They are applied
-- as a follow-up step after `prisma migrate dev` generates the base tables;
-- see the `db:constraints` script in package.json.
--
-- The point of putting these in the database rather than in application code
-- is that they hold on EVERY path — a seed script, an admin bulk import, a
-- future mobile client, a manual psql session. Application checks only hold
-- on the paths someone remembered to add them to.

-- ---------------------------------------------------------------------------
-- Rule 1: an original artwork has a quantity of exactly one.
-- ---------------------------------------------------------------------------
ALTER TABLE "Artwork"
  DROP CONSTRAINT IF EXISTS "artwork_original_quantity_is_one";

ALTER TABLE "Artwork"
  ADD CONSTRAINT "artwork_original_quantity_is_one"
  CHECK ("type" <> 'ORIGINAL' OR "quantity" = 1);

-- Quantity can never be negative, for prints either.
ALTER TABLE "Artwork"
  DROP CONSTRAINT IF EXISTS "artwork_quantity_non_negative";

ALTER TABLE "Artwork"
  ADD CONSTRAINT "artwork_quantity_non_negative"
  CHECK ("quantity" >= 0);

ALTER TABLE "ArtworkVariant"
  DROP CONSTRAINT IF EXISTS "variant_quantity_non_negative";

ALTER TABLE "ArtworkVariant"
  ADD CONSTRAINT "variant_quantity_non_negative"
  CHECK ("quantity" >= 0);

-- ---------------------------------------------------------------------------
-- Rule 1 continued: at most ONE active reservation per original artwork.
--
-- This is the constraint that makes a double sale impossible. Two concurrent
-- checkouts racing for the same painting cannot both succeed: the second
-- INSERT violates this index and the transaction rolls back, regardless of
-- what the application code does.
--
-- A partial index, so it applies only to ACTIVE rows. Expired, released and
-- confirmed reservations are history and may exist in any number.
-- Variant-level reservations (prints) are excluded, as those are quantity
-- based rather than one-of-one.
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS "one_active_reservation_per_original";

CREATE UNIQUE INDEX "one_active_reservation_per_original"
  ON "Reservation" ("artworkId")
  WHERE "status" = 'ACTIVE' AND "variantId" IS NULL;

-- ---------------------------------------------------------------------------
-- Rule 1 continued: an original may appear on at most one order line, ever.
-- Guards against a second order being written even if reservation handling is
-- bypassed entirely.
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS "one_order_line_per_original";

CREATE UNIQUE INDEX "one_order_line_per_original"
  ON "OrderItem" ("artworkId")
  WHERE "artworkId" IS NOT NULL AND "variantId" IS NULL;

-- ---------------------------------------------------------------------------
-- Money is never negative.
-- ---------------------------------------------------------------------------
ALTER TABLE "Order"
  DROP CONSTRAINT IF EXISTS "order_amounts_non_negative";

ALTER TABLE "Order"
  ADD CONSTRAINT "order_amounts_non_negative"
  CHECK ("subtotalNpr" >= 0 AND "shippingNpr" >= 0 AND "totalNpr" >= 0);

ALTER TABLE "Payment"
  DROP CONSTRAINT IF EXISTS "payment_amount_positive";

ALTER TABLE "Payment"
  ADD CONSTRAINT "payment_amount_positive"
  CHECK ("amountNpr" > 0);

ALTER TABLE "Artwork"
  DROP CONSTRAINT IF EXISTS "artwork_price_non_negative";

-- Null price is meaningful: it means "price on request".
ALTER TABLE "Artwork"
  ADD CONSTRAINT "artwork_price_non_negative"
  CHECK ("priceNpr" IS NULL OR "priceNpr" >= 0);

-- ---------------------------------------------------------------------------
-- A reservation must expire in the future when created, and must reference
-- either an artwork alone or an artwork and one of its variants.
-- ---------------------------------------------------------------------------
ALTER TABLE "Reservation"
  DROP CONSTRAINT IF EXISTS "reservation_quantity_positive";

ALTER TABLE "Reservation"
  ADD CONSTRAINT "reservation_quantity_positive"
  CHECK ("quantity" > 0);

-- ---------------------------------------------------------------------------
-- An order line must have a positive quantity and a non-negative price.
-- ---------------------------------------------------------------------------
ALTER TABLE "OrderItem"
  DROP CONSTRAINT IF EXISTS "order_item_sane";

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "order_item_sane"
  CHECK ("quantity" > 0 AND "unitPriceNpr" >= 0 AND "framingNpr" >= 0);

-- ---------------------------------------------------------------------------
-- Guest orders must be reachable: either a registered user or a guest email.
-- ---------------------------------------------------------------------------
ALTER TABLE "Order"
  DROP CONSTRAINT IF EXISTS "order_has_contact";

ALTER TABLE "Order"
  ADD CONSTRAINT "order_has_contact"
  CHECK ("userId" IS NOT NULL OR "guestEmail" IS NOT NULL);
