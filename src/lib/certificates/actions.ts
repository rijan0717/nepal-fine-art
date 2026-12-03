"use server";

import { revalidatePath } from "next/cache";
import { connectDb, AuditLog, Certificate } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

export type CertificateActionState = { ok?: boolean; error?: string };

/**
 * Revokes a certificate, or restores one revoked by mistake.
 *
 * Admin only, and audited. A certificate is the document a future buyer
 * relies on, so withdrawing one is a claim about provenance rather than
 * housekeeping — it needs to be attributable.
 *
 * Revoking never deletes. The record stays, and /verify keeps answering
 * for it: someone holding a revoked card most needs to be told that it is
 * revoked, and a deleted certificate would read to them as a typo.
 */
export async function setCertificateRevokedAction(
  id: string,
  revoked: boolean,
): Promise<CertificateActionState> {
  const user = await requireRole("ADMIN");

  await connectDb();
  const certificate = await Certificate.findById(id);
  if (!certificate) return { error: "That certificate no longer exists." };

  await Certificate.updateOne(
    { _id: id },
    { $set: { revokedAt: revoked ? new Date() : null } },
  );

  await AuditLog.create({
    actor: user.id,
    action: revoked ? "certificate.revoke" : "certificate.restore",
    entityType: "Certificate",
    entityId: id,
    before: { revokedAt: certificate.revokedAt },
    after: { revokedAt: revoked ? new Date() : null },
  });

  revalidatePath("/admin/certificates");
  revalidatePath(`/verify/${certificate.verificationCode}`);
  return { ok: true };
}
