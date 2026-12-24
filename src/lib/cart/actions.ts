/* eslint-disable @typescript-eslint/no-explicit-any */
"use server";

import { connectDb, Artwork, Reservation } from "@/lib/db";
import { reserveOriginal, releaseReservation } from "@/lib/orders/reservations";
import { consumeByIp, RULES } from "@/lib/security/rate-limit";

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
  // An opaque owner token chosen by the browser. Nothing here trusts it
  // beyond "the same cart may extend its own hold", but it is written to
  // the database, so it is capped rather than taken at whatever length
  // arrives.
  if (typeof cartId !== "string" || cartId.length === 0 || cartId.length > 100) {
    return { ok: false, unavailable: [] };
  }

  const wanted = artworkIds.slice(0, 20);

  /**
   * Rate limited, because this action takes stock off the market.
   *
   * It is a server action, so it is reachable over HTTP by anyone, with no
   * session and — until now — no limit at all. A loop calling it with
   * invented cart ids could hold every original in the catalogue for
   * fifteen minutes at a time and keep renewing them, and the storefront
   * would show the whole gallery as RESERVED with nothing to buy. Nobody
   * has to breach anything for that; it is what the endpoint does.
   *
   * WHAT IS COUNTED IS THE POINT. Counting calls would not help — one call
   * holds up to twenty pieces, so fifteen calls is still the whole
   * catalogue. What is counted is each NEW original this address takes off
   * the market. A cart this caller already holds is free, so editing a
   * cart, refreshing checkout or coming back inside the hold window costs
   * nothing, while an address working through the catalogue runs out after
   * `RULES.reserve.limit` distinct pieces.
   */
  await connectDb();
  const held = await Reservation.find({
    cartId,
    artwork: { $in: wanted },
    status: "ACTIVE",
    variantId: null,
    expiresAt: { $gt: new Date() },
  })
    .select("artwork")
    .lean();

  const alreadyHeld = new Set(held.map((r: any) => String(r.artwork)));
  const fresh = wanted.filter((id) => !alreadyHeld.has(id));

  for (let i = 0; i < fresh.length; i += 1) {
    if ((await consumeByIp(RULES.reserve)).limited) {
      // Reported as "unavailable" rather than as an error of its own: the
      // cart page already knows how to show that, and the reservation
      // genuinely did not happen.
      return {
        ok: false,
        unavailable: wanted.map((artworkId) => ({
          artworkId,
          reason: "RATE_LIMITED",
        })),
      };
    }
  }

  const taken: string[] = [];
  const unavailable: { artworkId: string; reason: string }[] = [];
  let expiresAt: Date | null = null;

  for (const artworkId of wanted) {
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
