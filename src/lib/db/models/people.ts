import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Users, sessions and lead capture.
 *
 * Roles rank CUSTOMER < TRANSLATOR < EDITOR < ADMIN. TRANSLATOR is separate
 * rather than merely lower so Nepali review can be delegated to someone
 * trusted with language without also granting access to orders
 * (proposal section 5.3).
 */

// Defined in lib/auth/roles.ts, which imports nothing, and re-exported
// here so the schema below and every existing import keep working. A
// client component that needs the list must import it from there: this
// file pulls in mongoose, and with it the MongoDB driver, which does
// not belong in a browser bundle.
export { ROLES } from "@/lib/auth/roles";
import { ROLES } from "@/lib/auth/roles";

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
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    // Optional: an account created through Google has no password at all.
    // Requiring one here would mean inventing a hash nobody can use, which
    // is worse than the field being absent and the login path saying so.
    passwordHash: { type: String, default: null },

    // Google's stable subject claim. Sparse so the unique index only covers
    // accounts that actually have one — without it every password account
    // would collide on null.
    googleId: { type: String, default: null, unique: true, sparse: true },
    avatarUrl: { type: String, default: null },

    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ROLES, default: "CUSTOMER", index: true },
    emailVerifiedAt: { type: Date, default: null },
    preferredLocale: { type: String, enum: ["en", "ne"], default: "en" },

    marketingConsent: { type: Boolean, default: false },
    marketingConsentAt: Date,

    // Embedded: addresses and the wishlist are only ever read with the user.
    addresses: [addressSchema],
    wishlist: [{ type: Schema.Types.ObjectId, ref: "Artwork" }],

    /**
     * The signed-in cart.
     *
     * A reference and a timestamp, NOT the title, price or photograph the
     * guest cart carries in localStorage. A cart can sit for weeks; a price
     * copied into it the day it was filled would quietly go stale, and the
     * gallery would be showing one figure and charging another. The display
     * fields are rebuilt from the artwork on read, which is also what
     * `/api/wishlist` does.
     *
     * No quantity. Originals are one of a kind, and the guest cart has no
     * quantity either — two lines for the same work is not a thing that can
     * be expressed, which is what makes merging a plain union.
     *
     * Adding to this reserves NOTHING. Stock is held at checkout under a
     * row lock; see the note in lib/cart/store.ts.
     */
    cart: [
      {
        _id: false,
        artwork: { type: Schema.Types.ObjectId, ref: "Artwork", required: true },
        addedAt: { type: Date, default: Date.now },
      },
    ],

    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

/**
 * Refresh-token sessions.
 *
 * Tokens are stored hashed, so a database leak does not hand an attacker
 * usable sessions. `replacedBy` is what makes reuse detection possible: a
 * rotated token should never be presented twice, and seeing one means the
 * chain leaked, so the whole family is revoked.
 */
const sessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    userAgent: String,
    ipAddress: String,
    expiresAt: { type: Date, required: true },
    persistent: { type: Boolean, default: true },
    revokedAt: { type: Date, default: null },
    replacedBy: { type: Schema.Types.ObjectId, ref: "Session", default: null },
  },
  { timestamps: true },
);

// MongoDB removes expired sessions on its own, so nothing has to remember to
// sweep them. The document is deleted once `expiresAt` passes.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const verificationTokenSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    purpose: { type: String, enum: ["EMAIL_VERIFY", "PASSWORD_RESET"], required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

verificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// ---------------------------------------------------------------------------
// Lead capture
// ---------------------------------------------------------------------------

export const INQUIRY_TYPES = [
  "PRICE_REQUEST",
  "OFFER",
  "COMMISSION",
  "GENERAL",
] as const;

export const INQUIRY_STATUSES = [
  "NEW",
  "IN_PROGRESS",
  "QUOTED",
  "ACCEPTED",
  "DECLINED",
  "CLOSED",
] as const;

const inquirySchema = new Schema(
  {
    type: { type: String, enum: INQUIRY_TYPES, required: true },
    status: { type: String, enum: INQUIRY_STATUSES, default: "NEW" },
    artwork: { type: Schema.Types.ObjectId, ref: "Artwork", default: null },

    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: String,
    locale: { type: String, enum: ["en", "ne"], default: "en" },

    message: String,
    briefSubject: String,
    widthCm: Number,
    heightCm: Number,
    budgetNpr: Number,
    deadline: Date,
    referenceUrls: [String],

    /**
     * Reference photographs attached to a commission brief.
     *
     * STORAGE KEYS, not URLs. A reference is usually a photograph of the
     * client's own wall, their child, or a family heirloom; it goes to
     * private storage like a payment receipt, and the only way to see one
     * is an admin-guarded route. There is no URL that reaches it.
     */
    referenceKeys: [String],

    offerNpr: Number,
    quoteNpr: Number,
  },
  { timestamps: true },
);

inquirySchema.index({ status: 1, createdAt: -1 });

/** Turns a sold piece — the gallery's best-ranking pages — into a lead
 *  rather than a dead end (proposal section 5.1). */
const waitlistSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    locale: { type: String, enum: ["en", "ne"], default: "en" },
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    artwork: { type: Schema.Types.ObjectId, ref: "Artwork", default: null },
    theme: { type: Schema.Types.ObjectId, ref: "Theme", default: null },
    maxPriceNpr: Number,
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Signing up twice for the same thing is a no-op rather than an error, so the
// pairing is unique and the insert is guarded by the application.
waitlistSchema.index({ email: 1, artwork: 1, theme: 1 }, { unique: true });

const subscriberSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    locale: { type: String, enum: ["en", "ne"], default: "en" },
    source: String,
    consentedAt: { type: Date, default: Date.now },
    unsubAt: { type: Date, default: null },
  },
  { timestamps: true },
);

/** Immutable record of every administrative action (proposal section 13). */
const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", default: null },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: String,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ipAddress: String,
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type SessionDoc = InferSchemaType<typeof sessionSchema>;
export type VerificationTokenDoc = InferSchemaType<typeof verificationTokenSchema>;
export type InquiryDoc = InferSchemaType<typeof inquirySchema>;
export type WaitlistDoc = InferSchemaType<typeof waitlistSchema>;
export type SubscriberDoc = InferSchemaType<typeof subscriberSchema>;
export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema);
export const Session: Model<SessionDoc> =
  (models.Session as Model<SessionDoc>) ?? model<SessionDoc>("Session", sessionSchema);
export const VerificationToken: Model<VerificationTokenDoc> =
  (models.VerificationToken as Model<VerificationTokenDoc>) ??
  model<VerificationTokenDoc>("VerificationToken", verificationTokenSchema);
export const Inquiry: Model<InquiryDoc> =
  (models.Inquiry as Model<InquiryDoc>) ?? model<InquiryDoc>("Inquiry", inquirySchema);
export const Waitlist: Model<WaitlistDoc> =
  (models.Waitlist as Model<WaitlistDoc>) ?? model<WaitlistDoc>("Waitlist", waitlistSchema);
export const Subscriber: Model<SubscriberDoc> =
  (models.Subscriber as Model<SubscriberDoc>) ??
  model<SubscriberDoc>("Subscriber", subscriberSchema);
export const AuditLog: Model<AuditLogDoc> =
  (models.AuditLog as Model<AuditLogDoc>) ?? model<AuditLogDoc>("AuditLog", auditLogSchema);
