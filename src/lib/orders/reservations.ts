import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

/**
 * Reservation service — proposal section 10.5, rules 2, 3 and 8.
 *
 * This is the most important code in the application. Everything else can be
 * fixed after the fact; selling the same original twice cannot.
 *
 * The guarantee has three layers, deliberately:
 *
 *   1. A row lock (`SELECT ... FOR UPDATE`) so two concurrent checkouts
 *      serialise rather than both reading "available" and both proceeding.
 *   2. A partial unique index in the database permitting one ACTIVE
 *      reservation per original, which holds even if this function is
 *      bypassed entirely.
 *   3. The checks below, which exist to produce a good error message rather
 *      than to provide the guarantee.
 *
 * Layer 2 is the actual guarantee. Layers 1 and 3 make it a pleasant
 * experience rather than a constraint violation surfaced to a buyer.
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

/**
 * Reserves an original for a cart.
 *
 * Runs at Serializable isolation. The row lock alone prevents the common
 * race, but Serializable also protects against the subtler one where two
 * transactions each insert a reservation after the other's snapshot was
 * taken.
 */
export async function reserveOriginal(
  artworkId: string,
  cartId: string,
): Promise<ReservationOutcome> {
  const expiresAt = new Date(Date.now() + RESERVATION_MINUTES * 60 * 1000);

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Lock the artwork row for the life of this transaction. Any
        // concurrent checkout for the same piece blocks here until we commit
        // or roll back, instead of reading a stale "available".
        const locked = await tx.$queryRaw<
          {
            id: string;
            status: string;
            physicalLocation: string;
            priceNpr: Prisma.Decimal | null;
            type: string;
          }[]
        >`
          SELECT id, status, "physicalLocation", "priceNpr", type
          FROM "Artwork"
          WHERE id = ${artworkId} AND "deletedAt" IS NULL
          FOR UPDATE
        `;

        const artwork = locked[0];
        if (!artwork) return { ok: false as const, reason: "NOT_FOUND" as const };

        if (artwork.physicalLocation === "ON_LOAN") {
          return { ok: false as const, reason: "ON_LOAN" as const };
        }
        if (artwork.status !== "AVAILABLE") {
          return { ok: false as const, reason: "NOT_AVAILABLE" as const };
        }
        if (artwork.priceNpr === null) {
          // Price on request captures an enquiry, never a direct purchase.
          return { ok: false as const, reason: "PRICE_ON_REQUEST" as const };
        }

        // Sweep this artwork's expired holds before testing for a live one,
        // so a lapsed cart never blocks a genuine buyer.
        await tx.reservation.updateMany({
          where: {
            artworkId,
            status: "ACTIVE",
            expiresAt: { lt: new Date() },
          },
          data: { status: "EXPIRED" },
        });

        const existing = await tx.reservation.findFirst({
          where: { artworkId, status: "ACTIVE", variantId: null },
        });

        if (existing) {
          // The same cart returning to checkout extends its own hold rather
          // than being told the piece is taken by itself.
          if (existing.cartId === cartId) {
            const extended = await tx.reservation.update({
              where: { id: existing.id },
              data: { expiresAt },
            });
            return {
              ok: true as const,
              reservationId: extended.id,
              expiresAt: extended.expiresAt,
            };
          }
          return { ok: false as const, reason: "ALREADY_RESERVED" as const };
        }

        const created = await tx.reservation.create({
          data: { artworkId, cartId, status: "ACTIVE", expiresAt, quantity: 1 },
        });

        await tx.artwork.update({
          where: { id: artworkId },
          data: { status: "RESERVED" },
        });

        return {
          ok: true as const,
          reservationId: created.id,
          expiresAt: created.expiresAt,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    // A unique-violation here means the partial index did its job: another
    // transaction won the race. That is a correct outcome, not a fault.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, reason: "ALREADY_RESERVED" };
    }
    throw error;
  }
}

/** Releases a hold and returns the piece to stock. */
export async function releaseReservation(reservationId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation || reservation.status !== "ACTIVE") return;

    await tx.reservation.update({
      where: { id: reservationId },
      data: { status: "RELEASED" },
    });

    // Only return the artwork to AVAILABLE if it is still merely RESERVED.
    // If payment confirmed in the meantime it is SOLD, and releasing a stale
    // hold must not undo that.
    await tx.artwork.updateMany({
      where: { id: reservation.artworkId, status: "RESERVED" },
      data: { status: "AVAILABLE" },
    });
  });
}

/**
 * Sweeps every expired hold.
 *
 * Run on a schedule, never from a page render. Expiry that depends on
 * another visitor loading a page means a lapsed cart can hold a painting
 * indefinitely on a quiet day (proposal section 10.5, rule 3).
 */
export async function sweepExpiredReservations(): Promise<number> {
  const expired = await prisma.reservation.findMany({
    where: { status: "ACTIVE", expiresAt: { lt: new Date() } },
    select: { id: true, artworkId: true },
  });

  if (expired.length === 0) return 0;

  await prisma.$transaction([
    prisma.reservation.updateMany({
      where: { id: { in: expired.map((r) => r.id) } },
      data: { status: "EXPIRED" },
    }),
    prisma.artwork.updateMany({
      where: {
        id: { in: expired.map((r) => r.artworkId) },
        status: "RESERVED",
      },
      data: { status: "AVAILABLE" },
    }),
  ]);

  return expired.length;
}

/** Marks a hold as fulfilled once payment is confirmed. */
export async function confirmReservation(
  reservationId: string,
  orderId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.update({
      where: { id: reservationId },
      data: { status: "CONFIRMED", orderId },
    });

    await tx.artwork.update({
      where: { id: reservation.artworkId },
      data: { status: "SOLD" },
    });
  });
}
