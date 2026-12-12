import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Commerce models — reservations, orders and payments.
 *
 * Designed so the system does NOT need multi-document transactions, because
 * MongoDB only offers those on a replica set and a standalone `mongod`
 * cannot run them. Two choices make that work:
 *
 *   1. Order lines are EMBEDDED in the order document. An order and its items
 *      are therefore written in one atomic operation by definition, which is
 *      the thing a transaction would otherwise be buying us.
 *
 *   2. Stock changes are single-document atomic updates — `findOneAndUpdate`
 *      with the expected status in the filter. That is a compare-and-set, and
 *      it is atomic on one document with no transaction required.
 *
 * The partial unique index on Reservation is what actually guarantees an
 * original can never be sold twice (proposal section 10.5, rule 1).
 */

export const RESERVATION_STATUSES = [
  "ACTIVE",
  "CONFIRMED",
  "EXPIRED",
  "RELEASED",
] as const;

const reservationSchema = new Schema(
  {
    artwork: { type: Schema.Types.ObjectId, ref: "Artwork", required: true },
    variantId: { type: Schema.Types.ObjectId, default: null },
    cartId: { type: String, required: true, index: true },
    quantity: { type: Number, default: 1, min: 1 },
    status: { type: String, enum: RESERVATION_STATUSES, default: "ACTIVE" },
    expiresAt: { type: Date, required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", default: null },
  },
  { timestamps: true },
);

/**
 * At most ONE active reservation per original.
 *
 * This is the constraint the whole model exists to protect. Two concurrent
 * checkouts for the same painting cannot both succeed: the second insert
 * violates this index and fails with duplicate key error E11000, whatever the
 * application code does.
 *
 * Partial, so it applies only to ACTIVE rows — expired, released and
 * confirmed reservations are history and may exist in any number. Variant
 * reservations (prints) are excluded, since those are quantity-based rather
 * than one-of-one.
 */
reservationSchema.index(
  { artwork: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "ACTIVE", variantId: null },
    name: "one_active_reservation_per_original",
  },
);

reservationSchema.index({ status: 1, expiresAt: 1 });

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export const ORDER_STATUSES = [
  "PLACED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
] as const;

export const PAYMENT_STATUSES = [
  "PENDING",
  "AWAITING_VERIFICATION",
  "CONFIRMED",
  "FAILED",
  "REFUNDED",
] as const;

/**
 * One method. Khalti, eSewa, Fonepay and bank transfer were all dropped on
 * 12/12/2026 — the gateways were never onboarded and bank transfer went
 * with them, leaving cash on delivery as the whole of it.
 *
 * Orders placed before that date keep whichever method they were written
 * with. Mongoose validates an enum on write, not on read, so those records
 * still load; what this stops is a NEW payment being written with a method
 * nothing in the application can settle.
 */
export const PAYMENT_METHODS = ["CASH_ON_DELIVERY"] as const;

/** Embedded. Prices are copied at purchase time: an artwork's price may
 *  change later, but what the buyer agreed to must not. */
const orderItemSchema = new Schema(
  {
    artwork: { type: Schema.Types.ObjectId, ref: "Artwork", default: null },
    variantId: { type: Schema.Types.ObjectId, default: null },
    titleEn: { type: String, required: true },
    titleNe: String,
    unitPriceNpr: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 1 },
    framingLabel: String,
    framingNpr: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
);

/** Embedded. The customer timeline and the audit trail read from one place. */
const statusEventSchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: String,
    actor: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const addressSchema = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: String,
    municipality: String,
    district: String,
    province: String,
    postalCode: String,
    country: { type: String, default: "NP" },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNo: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    guestEmail: { type: String, default: null, index: true },
    guestPhone: String,
    locale: { type: String, enum: ["en", "ne"], default: "en" },

    shippingAddress: addressSchema,

    subtotalNpr: { type: Number, default: 0, min: 0 },
    shippingNpr: { type: Number, default: 0, min: 0 },
    totalNpr: { type: Number, default: 0, min: 0 },

    /** Display only. Settlement is always NPR (proposal section 5.2). */
    displayCurrency: String,
    displayRate: Number,

    status: { type: String, enum: ORDER_STATUSES, default: "PLACED" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },

    courier: String,
    trackingNo: String,
    /** Lets a guest track an order without an account. Stored hashed. */
    trackingTokenHash: { type: String, default: null },

    items: [orderItemSchema],
    statusEvents: [statusEventSchema],

    placedAt: { type: Date, default: Date.now },

    /**
     * Trash, not delete.
     *
     * An order is an accounting record and a promise to a buyer, so there
     * is no operation anywhere in this application that removes one. The
     * admin's "move to trash" sets this instead: the order leaves the
     * working lists, keeps its number, its money and its history, and can
     * be restored.
     *
     * It does NOT cancel the order, does not refund anything and does not
     * release the artwork — those are status transitions with their own
     * rules in the state machine. Trashing a live order and expecting the
     * painting back on sale is the mistake this comment exists to prevent;
     * the trash view says so on screen as well.
     */
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

/** An order must be reachable: a registered user or a guest email. */
orderSchema.pre("validate", function requireContact() {
  if (!this.user && !this.guestEmail) {
    throw new Error("An order needs either a user or a guest email.");
  }
});

orderSchema.index({ status: 1, placedAt: -1 });
orderSchema.index({ user: 1 });
// Every admin list filters on "not trashed" first.
orderSchema.index({ deletedAt: 1, placedAt: -1 });

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },
    amountNpr: { type: Number, required: true, min: 1 },
    gatewayReference: { type: String, index: true },

    /**
     * Unique, which is what makes a duplicate gateway callback a no-op rather
     * than a second charge (proposal section 10.5, rule 5). Duplicate and
     * out-of-order callbacks are the commonest cause of double charges in
     * gateway integrations, so this is enforced by the database rather than
     * by remembering to check.
     */
    idempotencyKey: { type: String, required: true, unique: true },

    rawCallback: Schema.Types.Mixed,
    signatureValid: Boolean,
    verifiedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

const certificateSchema = new Schema(
  {
    verificationCode: { type: String, required: true, unique: true },
    artwork: { type: Schema.Types.ObjectId, ref: "Artwork", required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    pdfUrl: String,
    issuedAt: { type: Date, default: Date.now },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type ReservationDoc = InferSchemaType<typeof reservationSchema>;
export type OrderDoc = InferSchemaType<typeof orderSchema>;
export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export type CertificateDoc = InferSchemaType<typeof certificateSchema>;

export const Reservation: Model<ReservationDoc> =
  (models.Reservation as Model<ReservationDoc>) ??
  model<ReservationDoc>("Reservation", reservationSchema);
export const Order: Model<OrderDoc> =
  (models.Order as Model<OrderDoc>) ?? model<OrderDoc>("Order", orderSchema);
export const Payment: Model<PaymentDoc> =
  (models.Payment as Model<PaymentDoc>) ??
  model<PaymentDoc>("Payment", paymentSchema);
export const Certificate: Model<CertificateDoc> =
  (models.Certificate as Model<CertificateDoc>) ??
  model<CertificateDoc>("Certificate", certificateSchema);
