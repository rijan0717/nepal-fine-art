"use server";

import { revalidatePath } from "next/cache";
import { connectDb, AuditLog, Inquiry } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import type { InquiryStatus } from "@/lib/orders/types";

/** Moves an enquiry through its workflow, with an audit entry. */
export async function setInquiryStatusAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN");

  const id = String(formData.get("id") ?? "");
  const status = formData.get("status") as InquiryStatus | null;
  if (!id || !status) return;

  await connectDb();
  const before = await Inquiry.findById(id).lean();
  if (!before) return;

  await Inquiry.updateOne({ _id: id }, { $set: { status } });

  await AuditLog.create({
    actor: user.id,
    action: `inquiry.${status.toLowerCase()}`,
    entityType: "Inquiry",
    entityId: id,
    before: { status: before.status },
    after: { status },
  });

  revalidatePath("/admin/enquiries");
}
