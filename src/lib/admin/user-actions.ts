"use server";

import { revalidatePath } from "next/cache";
import { connectDb, AuditLog, Session, User } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/db/models/people";
import type { Role } from "@/lib/auth/session";

/**
 * Changing what someone may do.
 *
 * ADMIN only, and the three rules below are what keep this from being the
 * privilege-escalation hole in an otherwise careful application:
 *
 *   1. **Nobody changes their own role.** Not even downward. The check is
 *      not about demotion being dangerous — it is that "edit my own role" is
 *      the shape every escalation takes, and refusing it outright removes
 *      the whole class.
 *   2. **The last administrator cannot be demoted.** An application with no
 *      administrator cannot be repaired from inside itself; recovering it
 *      means a shell and a database client.
 *   3. **Every change is audited** with the before and after, because "who
 *      made that person an editor" is a question that gets asked only after
 *      something has gone wrong.
 *
 * A role change also revokes that user's sessions. Their access token
 * carries the old role for up to fifteen minutes, and a demotion that leaves
 * the demoted person holding their old powers for a quarter of an hour is
 * not a demotion.
 */

export async function setUserRoleAction(
  userId: string,
  role: string,
): Promise<void> {
  const actor = await requireRole("ADMIN");

  if (!/^[a-f0-9]{24}$/i.test(userId)) return;
  if (!(ROLES as readonly string[]).includes(role)) return;
  if (userId === actor.id) return;

  await connectDb();

  const before = await User.findById(userId).select("name email role").lean();
  if (!before) return;
  if (before.role === role) return;

  if (before.role === "ADMIN" && role !== "ADMIN") {
    const admins = await User.countDocuments({ role: "ADMIN", deletedAt: null });
    if (admins <= 1) return;
  }

  const after = await User.findByIdAndUpdate(
    userId,
    { $set: { role: role as Role } },
    { returnDocument: "after" },
  );

  // The old role is baked into any access token they are holding.
  await Session.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  await AuditLog.create({
    actor: actor.id,
    action: "user.role.change",
    entityType: "User",
    entityId: userId,
    before: { role: before.role },
    after: { role: after?.role },
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
}
