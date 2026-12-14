import "server-only";
import { connectDb, Payment } from "@/lib/db";

/**
 * Reading an order's payment.
 *
 * All that is left of what was `payments/receipts.ts`. Cash on delivery is
 * the only method (12/12/2026), so there is no uploaded bank slip to store,
 * serve or verify — the courier hands over money and an administrator
 * records that it arrived. The storing, decoding and private-file serving
 * that went with bank transfer is gone with it.
 */

export type PaymentSummary = {
  id: string;
  method: string;
  status: string;
  amountNpr: number;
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
    verifiedAt: payment.verifiedAt ?? null,
  };
}
