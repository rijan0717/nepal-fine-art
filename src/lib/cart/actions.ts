/* eslint-disable @typescript-eslint/no-explicit-any */
"use server";

import { connectDb, Artwork } from "@/lib/db";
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

  await connectDb();
  const artworks: any[] = await Artwork.find({
    _id: { $in: artworkIds.slice(0, 50) },
  })
    .select(
      "titleEn titleNe slugEn slugNe priceNpr status physicalLocation deletedAt publishedAt images",
    )
    .lean();

  return artworks.map((a: any) => {
    let reason: CartLineState["reason"];

    if (a.deletedAt || !a.publishedAt) reason = "WITHDRAWN";
    else if (a.status === "SOLD") reason = "SOLD";
    else if (a.physicalLocation === "ON_LOAN") reason = "ON_LOAN";
    else if (a.status === "RESERVED") reason = "RESERVED";
    else if (a.priceNpr === null || a.priceNpr === undefined)
      reason = "PRICE_ON_REQUEST";

    return {
      artworkId: String(a._id),
      available: reason === undefined,
      reason,
      titleEn: a.titleEn,
      titleNe: a.titleNe ?? null,
      priceNpr: a.priceNpr != null ? String(a.priceNpr) : null,
      slugEn: a.slugEn,
      slugNe: a.slugNe,
      imageUrl: a.images?.[0]?.url ?? null,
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
