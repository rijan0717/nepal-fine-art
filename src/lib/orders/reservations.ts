import "server-only";
import { Types } from "mongoose";
import { connectDb, Artwork, Reservation } from "@/lib/db";

/**
 * Reservation service — proposal section 10.5, rules 2, 3 and 8.
 *
 * This is the most important code in the application. Everything else can be
 * fixed after the fact; selling the same original twice cannot.
 *
 * The relational design used `SELECT … FOR UPDATE` inside a transaction. On
 * MongoDB the equivalent is cleaner, and notably does NOT need a transaction:
 *
 *   1. `findOneAndUpdate` with the expected status in the FILTER is an atomic
 *      compare-and-set on a single document. Two concurrent checkouts both
 *      issue "find this artwork where status is AVAILABLE and set it to
 *      RESERVED"; MongoDB applies one and the other matches nothing. The
 *      loser is told so, rather than both reading "available" and proceeding.
 *
 *   2. A partial unique index on Reservation permits one ACTIVE reservation
 *      per original. Even if this function were bypassed entirely, a second
 *      insert fails with duplicate key error E11000.
 *
 * Layer 2 is the guarantee. Layer 1 makes it a civil experience rather than a
 * database error surfaced to a buyer.
 */

export const RESERVATION_MINUTES = 15;

export type ReservationOutcome =
  | { ok: true; reservationId: string; expiresAt: Date }
  | {
      ok: false;
      reason:
        | "NOT_FOUND"
        | "NOT_AVAILABLE"
        | "ALREADY_RESERVED"
        | "ON_LOAN"
        | "PRICE_ON_REQUEST";
    };

/** MongoDB duplicate key. Thrown when the partial unique index refuses a
 *  second active reservation. */
function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}

export async function reserveOriginal(
  artworkId: string,
  cartId: string,
): Promise<ReservationOutcome> {
  await connectDb();

  if (!Types.ObjectId.isValid(artworkId)) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  const expiresAt = new Date(Date.now() + RESERVATION_MINUTES * 60 * 1000);

  // Sweep this artwork's lapsed holds first, so an abandoned cart never
  // blocks a genuine buyer. `order: null` is essential: once a hold belongs
  // to a placed order it is no longer a shopping timer, and expiring it
  // would hand away a painting somebody is at the bank paying for.
  await Reservation.updateMany(
    {
      artwork: artworkId,
      status: "ACTIVE",
      order: null,
      expiresAt: { $lt: new Date() },
    },
    { $set: { status: "EXPIRED" } },
  );

  // The same cart returning to checkout extends its own hold rather than
  // being told the piece is taken by itself.
  const own = await Reservation.findOne({
    artwork: artworkId,
    status: "ACTIVE",
    variantId: null,
    order: null,
    cartId,
  });

  if (own) {
    own.expiresAt = expiresAt;
    await own.save();
    return {
      ok: true,
      reservationId: String(own._id),
      expiresAt: own.expiresAt,
    };
  }

  // Read first so we can report WHY rather than only that it failed.
  const current = await Artwork.findOne({ _id: artworkId, deletedAt: null })
    .select("status physicalLocation priceNpr")
    .lean();

  if (!current) return { ok: false, reason: "NOT_FOUND" };
  if (current.physicalLocation === "ON_LOAN") {
    return { ok: false, reason: "ON_LOAN" };
  }
  if (current.priceNpr === null || current.priceNpr === undefined) {
    // Price on request captures an enquiry, never a direct purchase.
    return { ok: false, reason: "PRICE_ON_REQUEST" };
  }
  if (current.status !== "AVAILABLE") {
    return { ok: false, reason: "NOT_AVAILABLE" };
  }

  // The atomic step. `status: "AVAILABLE"` is in the FILTER, not just checked
  // beforehand, so this is a compare-and-set: whichever concurrent request
  // arrives second matches no document and gets null.
  const claimed = await Artwork.findOneAndUpdate(
    {
      _id: artworkId,
      deletedAt: null,
      status: "AVAILABLE",
      physicalLocation: { $ne: "ON_LOAN" },
    },
    { $set: { status: "RESERVED" } },
    { returnDocument: "after" },
  );

  if (!claimed) return { ok: false, reason: "ALREADY_RESERVED" };

  try {
    const created = await Reservation.create({
      artwork: artworkId,
      cartId,
      status: "ACTIVE",
      expiresAt,
      quantity: 1,
      variantId: null,
    });

    return {
      ok: true,
      reservationId: String(created._id),
      expiresAt: created.expiresAt,
    };
  } catch (error) {
    // The index refused a second active hold. Put the artwork back, since we
    // flipped it to RESERVED a moment ago and now cannot honour that.
    await Artwork.updateOne(
      { _id: artworkId, status: "RESERVED" },
      { $set: { status: "AVAILABLE" } },
    );

    if (isDuplicateKey(error)) return { ok: false, reason: "ALREADY_RESERVED" };
    throw error;
  }
}

/** Releases a hold and returns the piece to stock. */
export async function releaseReservation(reservationId: string): Promise<void> {
  await connectDb();
  if (!Types.ObjectId.isValid(reservationId)) return;

  const reservation = await Reservation.findOneAndUpdate(
    { _id: reservationId, status: "ACTIVE" },
    { $set: { status: "RELEASED" } },
  );

  if (!reservation) return;

  // Only return it to AVAILABLE if it is still merely RESERVED. If payment
  // confirmed meanwhile it is SOLD, and releasing a stale hold must not
  // undo that.
  await Artwork.updateOne(
    { _id: reservation.artwork, status: "RESERVED" },
    { $set: { status: "AVAILABLE" } },
  );
}

/**
 * Sweeps every expired hold.
 *
 * Run on a schedule, never from a page render. Expiry that depends on another
 * visitor loading a page means a lapsed cart can hold a painting indefinitely
 * on a quiet day (proposal section 10.5, rule 3).
 */
export async function sweepExpiredReservations(): Promise<number> {
  await connectDb();

  const expired = await Reservation.find({
    status: "ACTIVE",
    // A hold attached to an order is held by that order, not by a browsing
    // timer, and is released only by cancelling the order.
    order: null,
    expiresAt: { $lt: new Date() },
  })
    .select("_id artwork")
    .lean();

  if (expired.length === 0) return 0;

  await Reservation.updateMany(
    { _id: { $in: expired.map((r) => r._id) } },
    { $set: { status: "EXPIRED" } },
  );

  await Artwork.updateMany(
    { _id: { $in: expired.map((r) => r.artwork) }, status: "RESERVED" },
    { $set: { status: "AVAILABLE" } },
  );

  return expired.length;
}

/** Marks a hold as fulfilled once payment is confirmed. */
export async function confirmReservation(
  reservationId: string,
  orderId: string,
): Promise<void> {
  await connectDb();

  const reservation = await Reservation.findOneAndUpdate(
    { _id: reservationId },
    { $set: { status: "CONFIRMED", order: orderId } },
    { returnDocument: "after" },
  );

  if (!reservation) return;

  await Artwork.updateOne(
    { _id: reservation.artwork },
    { $set: { status: "SOLD" } },
  );
}
