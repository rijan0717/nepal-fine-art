import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { connectDb, Order, Payment } from "@/lib/db";
import { trackingTokenMatches } from "@/lib/orders/checkout";
import { isValidOrderNo, normaliseOrderNo } from "@/lib/orders/order-number";
import { peekSessionUser } from "@/lib/auth/session";
import { getStorage } from "@/lib/media/storage";
import { ACCEPTED_RECEIPT_TYPES, MAX_RECEIPT_BYTES } from "./constants";

/**
 * Proof of a bank transfer, uploaded by the buyer.
 *
 * Bank transfer is the only payment method that works today, and until now
 * it had a hole in the middle: the gallery could mark a payment verified,
 * but the buyer had no way to send anything to verify. This closes it.
 *
 * Receipts are NOT public. A bank slip carries an account number, a name
 * and an amount, so it goes to private storage and is reachable only
 * through a route that checks for an administrator. That is the difference
 * between this and the artwork pipeline, which writes to `public/`.
 *
 * PDFs are accepted as well as images, because that is what a banking app
 * exports. They cannot be re-encoded the way an image can, so they are
 * checked by magic bytes and served back only as an attachment.
 */

export const RECEIPT_NAMESPACE = "receipts";

export { ACCEPTED_RECEIPT_TYPES, MAX_RECEIPT_BYTES } from "./constants";

export type ReceiptResult =
  | { ok: true }
  | { ok: false; error: string };

function looksLikePdf(buffer: Buffer): boolean {
  // %PDF- at the start. A file claiming application/pdf that does not
  // begin this way is something else wearing a PDF's name.
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

/**
 * Attaches a receipt to an order.
 *
 * Authorised the same way the confirmation page is: the tracking token
 * issued at checkout, or being signed in as the account that owns the
 * order. The order number alone is never enough — it appears in emails and
 * on courier slips.
 */
export async function attachReceipt(
  orderNoRaw: string,
  trackingToken: string | undefined,
  file: File,
): Promise<ReceiptResult> {
  const orderNo = normaliseOrderNo(orderNoRaw);
  if (!isValidOrderNo(orderNo)) {
    return { ok: false, error: "That order could not be found." };
  }

  if (file.size === 0) return { ok: false, error: "Choose a file to upload." };
  if (file.size > MAX_RECEIPT_BYTES) {
    return {
      ok: false,
      error: `Receipts must be ${Math.round(MAX_RECEIPT_BYTES / 1024 / 1024)}MB or smaller.`,
    };
  }
  if (!(ACCEPTED_RECEIPT_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, error: "Upload a photo or a PDF of the transfer." };
  }

  await connectDb();

  const order = await Order.findOne({ orderNo });
  if (!order) return { ok: false, error: "That order could not be found." };

  const user = await peekSessionUser();
  const owned = Boolean(user && order.user && String(order.user) === user.id);
  if (!owned && !trackingTokenMatches(order, trackingToken)) {
    // Same wording as "no such order", so this cannot be used to discover
    // which order numbers are real.
    return { ok: false, error: "That order could not be found." };
  }

  const payment = await Payment.findOne({ order: order._id });
  if (!payment) return { ok: false, error: "That order has no payment to confirm." };
  if (payment.method !== "BANK_TRANSFER") {
    return { ok: false, error: "This order is not being paid by bank transfer." };
  }
  if (payment.status === "CONFIRMED") {
    return { ok: false, error: "This payment has already been confirmed." };
  }

  const input = Buffer.from(await file.arrayBuffer());

  let stored: Buffer;
  let extension: string;

  if (file.type === "application/pdf") {
    if (!looksLikePdf(input)) {
      return { ok: false, error: "That file is not a readable PDF." };
    }
    stored = input;
    extension = "pdf";
  } else {
    try {
      // Decoded and re-encoded, so whatever else was stapled to the file
      // does not survive. Receipts are read by a person, so a modest size
      // is plenty — but legible, because an account number has to be.
      stored = await sharp(input, { failOn: "error" })
        .rotate()
        .resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 88 })
        .toBuffer();
      extension = "jpg";
    } catch {
      return { ok: false, error: "That file could not be read as an image." };
    }
  }

  const key = `${randomBytes(12).toString("hex")}.${extension}`;

  try {
    await getStorage().putPrivate(RECEIPT_NAMESPACE, key, stored);
  } catch (error) {
    console.error("[receipts] could not store", error);
    return { ok: false, error: "That file could not be stored. Please try again." };
  }

  await Payment.updateOne(
    { _id: payment._id },
    {
      $set: {
        // The key, not a URL — there is no URL. The admin route resolves
        // it after checking who is asking.
        receiptUrl: key,
        status: "AWAITING_VERIFICATION",
      },
    },
  );

  return { ok: true };
}

/** Reads a receipt back. Admin-only callers; the route enforces that. */
export async function readReceipt(key: string): Promise<Buffer | null> {
  return getStorage().getPrivate(RECEIPT_NAMESPACE, key);
}

/** What the buyer and the admin each need to know about the payment. */
export type PaymentSummary = {
  id: string;
  method: string;
  status: string;
  amountNpr: number;
  receiptKey: string | null;
  verifiedAt: Date | null;
};

export async function getPaymentForOrder(
  orderId: string,
): Promise<PaymentSummary | null> {
  await connectDb();
  const payment = await Payment.findOne({ order: orderId }).lean();
  if (!payment) return null;

  return {
    id: String(payment._id),
    method: payment.method,
    status: payment.status,
    amountNpr: payment.amountNpr,
    receiptKey: payment.receiptUrl ?? null,
    verifiedAt: payment.verifiedAt ?? null,
  };
}
