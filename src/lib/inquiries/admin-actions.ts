"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import type { InquiryStatus } from "@/generated/prisma/client";

/** Moves an enquiry through its workflow, with an audit entry. */
export async function setInquiryStatusAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN");

  const id = String(formData.get("id") ?? "");
  const status = formData.get("status") as InquiryStatus | null;
  if (!id || !status) return;

  const before = await prisma.inquiry.findUnique({ where: { id } });
  if (!before) return;

  await prisma.inquiry.update({ where: { id }, data: { status } });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `inquiry.${status.toLowerCase()}`,
      entityType: "Inquiry",
      entityId: id,
      before: { status: before.status },
      after: { status },
    },
  });

  revalidatePath("/admin/enquiries");
}
