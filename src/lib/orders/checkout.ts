import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { connectDb, Artwork, Order, Payment, Reservation } from "@/lib/db";
import { peekSessionUser, type SessionUser } from "@/lib/auth/session";
import {
  ALL_DISTRICTS,
  codAvailable,
  isValidNepaliPhone,
  provinceOf,
  PROVINCES,
  quoteShipping,
} from "@/lib/shipping/nepal";
import { enqueueEmail } from "@/lib/email/outbox";
import { generateOrderNo } from "./order-number";

/**
 * Turning a held cart into an order (proposal section 11).
 *
 * Three rules shape everything here:
 *
 *   1. **Nothing about money comes from the browser.** Prices, shipping and
 *      the total are read and computed on the server from the artwork
 *      records. The client sends an address and a payment method; that is
 *      all it is trusted with.
 *
 *   2. **The reservation is the authority on what is being bought.** The
 *      order is built from the ACTIVE holds belonging to this cart, not from
 *      a list of ids the client supplies. A caller cannot add a line it has
 *      not reserved, and a lapsed hold cannot be ordered against.
 *
 *   3. **The order document is written in one operation.** Lines are embedded
 *      and MongoDB guarantees a single-document write is atomic, so there is
 *      no window in which an order exists without its items. That is what a
 *      transaction would otherwise buy us, and transactions need a replica
 *      set this deployment does not assume.
 */

/**
 * What a buyer may choose at checkout.
 *
 * One entry, deliberately. Khalti, eSewa and Fonepay were dropped on
 * 12/12/2026 — merchant onboarding is a long lead the gallery is not
 * pursuing — and bank transfer went with them, so cash on delivery is the
 * whole of it. Left as a list because the schema, the form and the Payment
 * record all read it, so adding a gateway later is an entry here and a
 * branch at the Payment write, not a rewrite of the checkout.
 */
export const PAYMENT_CHOICES = ["CASH_ON_DELIVERY"] as const;
export type PaymentChoice = (typeof PAYMENT_CHOICES)[number];

const provinceCodes = PROVINCES.map((p) => p.code) as [string, ...string[]];

export const checkoutSchema = z.object({
  cartId: z.string().trim().min(8).max(128),
  locale: z.enum(["en", "ne"]).default("en"),

  fullName: z.string().trim().min(2, "Enter the recipient's full name").max(120),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .toLowerCase(),
  phone: z
    .string()
    .trim()
    .min(1, "A phone number is required for delivery")
    .max(40)
    .refine(isValidNepaliPhone, "Enter a Nepali phone number, e.g. 98XXXXXXXX"),

  line1: z.string().trim().min(3, "Enter the street address").max(200),
  line2: z.string().trim().max(200).optional(),
  municipality: z
    .string()
    .trim()
    .min(1, "Enter the municipality or ward")
    .max(120),
  district: z
    .string()
    .trim()
    .refine((v) => ALL_DISTRICTS.includes(v), "Choose a district"),
  province: z.enum(provinceCodes),
  postalCode: z.string().trim().max(20).optional(),

  paymentMethod: z.enum(PAYMENT_CHOICES),
  note: z.string().trim().max(1000).optional(),

  // Honeypot, as on the public forms. It accepts anything on purpose:
  // `max(0)` made the parse fail first, so the branch below never ran and
  // the refusal came back as a validation error naming this field — which
  // tells a bot exactly what caught it.
  website: z.string().optional(),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;

export type PlaceOrderResult =
  | {
      ok: true;
      orderNo: string;
      /** Shown once and never stored in the clear. The confirmation link
       *  carries it so a guest can return to the order without an account. */
      trackingToken: string;
      totalNpr: number;
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string[]>;
      /** True when the hold lapsed and the cart must be re-checked. */
      expired?: boolean;
    };

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}

/**
 * The lines this cart is entitled to buy, priced from the database.
 *
 * Returns the artwork documents behind the cart's live holds. A hold that has
 * lapsed, been released or already been attached to another order is not
 * included, so an expired checkout yields nothing rather than a free order.
 */
async function heldLines(cartId: string) {
  const holds = await Reservation.find({
    cartId,
    status: "ACTIVE",
    order: null,
    expiresAt: { $gt: new Date() },
  })
    .select("_id artwork expiresAt")
    .lean();

  if (holds.length === 0) return { holds: [], artworks: [] };

  const artworks = await Artwork.find({
    _id: { $in: holds.map((h) => h.artwork) },
    deletedAt: null,
  })
    .select("titleEn titleNe priceNpr status physicalLocation")
    .lean();

  return { holds, artworks };
}

/**
 * Writes the order.
 *
 * Retries on a duplicate order number. Six random characters from a
 * 27-letter alphabet collide about as often as lightning strikes twice, but
 * "about as often as" is not "never", and a buyer should not meet an error
 * page for it.
 */
async function createOrderDocument(
  payload: Record<string, unknown>,
): Promise<{ id: string; orderNo: string }> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const orderNo = generateOrderNo();
    try {
      const created = await Order.create({ ...payload, orderNo });
      return { id: String(created._id), orderNo };
    } catch (error) {
      if (!isDuplicateKey(error) || attempt === 2) throw error;
    }
  }
  throw new Error("Could not allocate an order number.");
}

/**
 * Who is placing the order.
 *
 * `peekSessionUser` is the one request-bound read in this file — everything
 * else is the input, the database and arithmetic. Passing the buyer in lets
 * the integration tests drive the real action against a real database
 * without a request to read a cookie from; omit it and the action reads the
 * session itself, which is what every caller in the app does.
 *
 * Deliberately checked with `in` rather than `?? await`: `{ user: null }`
 * means "a guest", and must not be mistaken for "nobody said".
 */
export type PlaceOrderOptions = { user?: SessionUser | null };

export async function placeOrder(
  input: CheckoutInput,
  options: PlaceOrderOptions = {},
): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;

  // Honeypot filled. Refuse without explaining why.
  if (data.website) {
    return { ok: false, error: "Your order could not be placed." };
  }

  // The district must belong to the province submitted with it. Without this
  // check a buyer in Jhapa can be charged the valley rate by editing one
  // select element.
  if (provinceOf(data.district) !== data.province) {
    return {
      ok: false,
      error: "That district is not in the selected province.",
      fieldErrors: { district: ["Choose a district in this province"] },
    };
  }

  await connectDb();

  const { holds, artworks } = await heldLines(data.cartId);

  if (holds.length === 0) {
    return {
      ok: false,
      expired: true,
      error:
        "Your 15-minute hold has lapsed. Return to the cart and start checkout again.",
    };
  }

  // Every held piece must still be sane to sell. The hold already flipped
  // these to RESERVED, so anything unexpected here means the catalogue moved
  // underneath: withdrawn, lent out, or switched to price-on-request.
  const byId = new Map(artworks.map((a) => [String(a._id), a]));
  const lines: {
    artwork: unknown;
    titleEn: string;
    titleNe?: string;
    unitPriceNpr: number;
    quantity: number;
  }[] = [];

  for (const hold of holds) {
    const artwork = byId.get(String(hold.artwork));
    if (!artwork || artwork.physicalLocation === "ON_LOAN") {
      return {
        ok: false,
        expired: true,
        error:
          "One of these pieces is no longer available. Please review your cart.",
      };
    }
    if (artwork.priceNpr === null || artwork.priceNpr === undefined) {
      return {
        ok: false,
        expired: true,
        error:
          "One of these pieces is now price on request. Please send an enquiry instead.",
      };
    }

    lines.push({
      artwork: artwork._id,
      titleEn: artwork.titleEn,
      titleNe: artwork.titleNe ?? undefined,
      unitPriceNpr: Number(artwork.priceNpr),
      quantity: 1,
    });
  }

  // Money, computed here and nowhere else.
  const subtotalNpr = lines.reduce((sum, l) => sum + l.unitPriceNpr, 0);
  const shipping = quoteShipping(data.district, lines.length, subtotalNpr);
  const totalNpr = subtotalNpr + shipping.amountNpr;

  // Cash on delivery is the only method, and it is offered everywhere.
  // Kept as a check rather than deleted so that reinstating a bound is one
  // edit in `shipping/nepal.ts` and nothing here.
  if (!codAvailable()) {
    return {
      ok: false,
      error: "Cash on delivery is not available for this order.",
      fieldErrors: { paymentMethod: ["Not available for this order"] },
    };
  }

  const user = "user" in options ? options.user : await peekSessionUser();
  const rawTrackingToken = randomBytes(24).toString("base64url");

  const { id: orderId, orderNo } = await createOrderDocument({
    user: user?.id ?? null,
    // Kept even for a signed-in buyer: the confirmation goes to the address
    // given at checkout, which need not be the account's.
    guestEmail: data.email,
    guestPhone: data.phone,
    locale: data.locale,
    shippingAddress: {
      fullName: data.fullName,
      phone: data.phone,
      line1: data.line1,
      line2: data.line2,
      municipality: data.municipality,
      district: data.district,
      province: data.province,
      postalCode: data.postalCode,
      country: "NP",
    },
    subtotalNpr,
    shippingNpr: shipping.amountNpr,
    totalNpr,
    status: "PLACED",
    paymentStatus: "PENDING",
    trackingTokenHash: hashToken(rawTrackingToken),
    items: lines,
    statusEvents: [
      { status: "PLACED", note: data.note || undefined, createdAt: new Date() },
    ],
    placedAt: new Date(),
  });

  /**
   * Attach the holds to the order.
   *
   * They stay ACTIVE — the piece is not SOLD until payment is confirmed — but
   * once `order` is set the expiry sweep leaves them alone. An order that
   * has been placed must not lose its painting to a fifteen-minute timer
   * while it is waiting on the courier.
   */
  await Reservation.updateMany(
    { _id: { $in: holds.map((h) => h._id) }, status: "ACTIVE", order: null },
    { $set: { order: orderId } },
  );

  /**
   * Open the payment record now, with a deterministic idempotency key.
   *
   * The unique index on that key is what makes a retried submission or a
   * duplicate gateway callback a no-op rather than a second charge. The key
   * is derived from the order, so there can only ever be one initial payment
   * per order however many times this runs.
   */
  await Payment.create({
    order: orderId,
    method: data.paymentMethod,
    // Cash on delivery is PENDING until the courier hands the money over;
    // nothing the buyer does at checkout can advance it.
    status: "PENDING",
    amountNpr: totalNpr,
    idempotencyKey: `order:${orderId}:initial`,
  }).catch((error: unknown) => {
    // A duplicate here means this order already has its payment row. That is
    // the idempotency guarantee working, not a failure.
    if (!isDuplicateKey(error)) throw error;
  });

  /**
   * Queue the confirmation.
   *
   * After the order is written, never before: an email for an order that
   * failed to save is worse than a late one. `enqueueEmail` does not throw
   * and does not wait on a provider, so a mail outage cannot fail a sale —
   * the row simply sits in the outbox until the worker drains it.
   *
   * The dedupe key is derived from the order, so a replayed server action
   * cannot produce a second confirmation.
   */
  await enqueueEmail({
    to: data.email,
    template: "ORDER_PLACED",
    locale: data.locale,
    dedupeKey: `order-placed:${orderId}`,
    payload: {
      orderNo,
      name: data.fullName,
      totalNpr,
      items: lines.map((l) =>
        data.locale === "ne" && l.titleNe ? l.titleNe : l.titleEn,
      ),
      paymentMethod: data.paymentMethod,
      trackingToken: rawTrackingToken,
    },
  });

  return { ok: true, orderNo, trackingToken: rawTrackingToken, totalNpr };
}

/**
 * Verifies a tracking token against an order.
 *
 * The token is 192 bits of random, so a plain hash comparison is enough:
 * there is no secret to leak through timing that an attacker could not more
 * cheaply guess at directly.
 */
export function trackingTokenMatches(
  order: { trackingTokenHash?: string | null },
  raw: string | undefined,
): boolean {
  if (!raw || !order.trackingTokenHash) return false;
  return hashToken(raw) === order.trackingTokenHash;
}
