"use server";

import { prisma } from "@/lib/db";
import { reserveOriginal, releaseReservation } from "@/lib/orders/reservations";

/**
 * Re-checks a cart against the catalogue.
 *
 * Called when the cart page loads and again before checkout. A guest cart
 * lives in the visitor's browser and can be days old, so by the time they
 * return a piece may be sold, withdrawn or on loan. Finding out at the
 * payment step is a far worse experience than finding out on the cart page.
 */

export type CartLineState = {
  artworkId: string;
  available: boolean;
  reason?: "SOLD" | "RESERVED" | "ON_LOAN" | "WITHDRAWN" | "PRICE_ON_REQUEST";
  titleEn: string;
  titleNe: string | null;
  priceNpr: string | null;
  slugEn: string;
  slugNe: string;
  imageUrl: string | null;
};

export async function validateCartAction(
  artworkIds: string[],
): Promise<CartLineState[]> {
  if (artworkIds.length === 0) return [];

  const artworks = await prisma.artwork.findMany({
    where: { id: { in: artworkIds.slice(0, 50) } },
    select: {
      id: true,
      titleEn: true,
      titleNe: true,
      slugEn: true,
      slugNe: true,
      priceNpr: true,
      status: true,
      physicalLocation: true,
      deletedAt: true,
      publishedAt: true,
      images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
    },
  });

  return artworks.map((a) => {
    let reason: CartLineState["reason"];

    if (a.deletedAt || !a.publishedAt) reason = "WITHDRAWN";
    else if (a.status === "SOLD") reason = "SOLD";
    else if (a.physicalLocation === "ON_LOAN") reason = "ON_LOAN";
    else if (a.status === "RESERVED") reason = "RESERVED";
    else if (a.priceNpr === null) reason = "PRICE_ON_REQUEST";

    return {
      artworkId: a.id,
      available: reason === undefined,
      reason,
      titleEn: a.titleEn,
      titleNe: a.titleNe,
      priceNpr: a.priceNpr?.toString() ?? null,
      slugEn: a.slugEn,
      slugNe: a.slugNe,
      imageUrl: a.images[0]?.url ?? null,
    };
  });
}

export type BeginCheckoutResult =
  | { ok: true; reservationIds: string[]; expiresAt: string }
  | { ok: false; unavailable: { artworkId: string; reason: string }[] };

/**
 * Reserves everything in the cart, or nothing.
 *
 * All-or-nothing on purpose. A part-reserved cart leaves the visitor paying
 * for some pieces while others slip away, and leaves the gallery holding
 * stock against an order that will not complete. Anything already reserved in
 * this call is released before returning.
 */
export async function beginCheckoutAction(
  cartId: string,
  artworkIds: string[],
): Promise<BeginCheckoutResult> {
  const taken: string[] = [];
  const unavailable: { artworkId: string; reason: string }[] = [];
  let expiresAt: Date | null = null;

  for (const artworkId of artworkIds.slice(0, 20)) {
    const outcome = await reserveOriginal(artworkId, cartId);
    if (outcome.ok) {
      taken.push(outcome.reservationId);
      expiresAt = outcome.expiresAt;
    } else {
      unavailable.push({ artworkId, reason: outcome.reason });
    }
  }

  if (unavailable.length > 0) {
    for (const id of taken) await releaseReservation(id);
    return { ok: false, unavailable };
  }

  return {
    ok: true,
    reservationIds: taken,
    expiresAt: (expiresAt ?? new Date()).toISOString(),
  };
}
