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

/**
 * Removing a certificate.
 *
 * Only one that has already been REVOKED. A certificate of authenticity is
 * the thing this gallery's provenance claim rests on, and its code is
 * printed on a card in a buyer's hand — deleting a live one turns their
 * card into a lookup that fails with no explanation. Revoking first makes
 * that a deliberate two-step decision, and leaves /verify able to say the
 * certificate was withdrawn rather than that it never existed.
 *
 * The record goes into the audit entry before it goes, because this is
 * provenance and "we deleted it" is not an acceptable answer on its own.
 */
export async function deleteCertificateAction(
  id: string,
): Promise<CertificateActionState> {
  const user = await requireRole("ADMIN");

  await connectDb();
  const certificate = await Certificate.findById(id).lean();
  if (!certificate) return { error: "That certificate no longer exists." };

  if (!certificate.revokedAt) {
    return {
      error:
        "Revoke this certificate before removing it. Its code may be printed on a card a buyer is holding.",
    };
  }

  await Certificate.deleteOne({ _id: id });

  await AuditLog.create({
    actor: user.id,
    action: "certificate.delete",
    entityType: "Certificate",
    entityId: id,
    before: certificate,
  });

  revalidatePath("/admin/certificates");
  return { ok: true };
}
