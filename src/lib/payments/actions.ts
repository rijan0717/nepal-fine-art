"use server";

import { revalidatePath } from "next/cache";
import { consumeByIp, RULES } from "@/lib/security/rate-limit";
import { attachReceipt, type ReceiptResult } from "./receipts";

/**
 * The buyer's half of bank transfer.
 *
 * Public and unauthenticated by design — a guest who checked out without
 * an account still has to be able to send proof — so it is rate limited
 * and the order is authorised by its tracking token inside `attachReceipt`.
 */
export async function uploadReceiptAction(
  orderNo: string,
  trackingToken: string | undefined,
  _prev: ReceiptResult | Record<string, never>,
  formData: FormData,
): Promise<ReceiptResult> {
  const limit = await consumeByIp(RULES.receiptUpload);
  if (limit.limited) {
    return {
      ok: false,
      error: "Too many attempts just now. Please wait a few minutes and retry.",
    };
  }

  const file = formData.get("receipt");
  if (!(file instanceof File)) {
    return { ok: false, error: "Choose a file to upload." };
  }

  const result = await attachReceipt(orderNo, trackingToken, file);

  if (result.ok) {
    revalidatePath(`/order/${orderNo}`);
  }

  return result;
}
