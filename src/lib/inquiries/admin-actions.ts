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

/**
 * Removing an enquiry.
 *
 * Enquiries carry a name, an email address and whatever somebody chose to
 * type into a public form, so "we no longer need this" has to be something
 * the gallery can act on rather than a status it can only set.
 *
 * The record is kept in the audit entry rather than being erased outright:
 * an enquiry deleted by mistake is a lost sale, and an administrator can
 * read it back. A genuine erasure request is then a second, deliberate step
 * against the audit log.
 */
export async function deleteInquiryAction(id: string): Promise<void> {
  const user = await requireRole("ADMIN");
  if (!/^[a-f0-9]{24}$/i.test(id)) return;

  await connectDb();
  const before = await Inquiry.findById(id).lean();
  if (!before) return;

  await Inquiry.deleteOne({ _id: id });

  await AuditLog.create({
    actor: user.id,
    action: "inquiry.delete",
    entityType: "Inquiry",
    entityId: id,
    before,
  });

  revalidatePath("/admin/enquiries");
}
