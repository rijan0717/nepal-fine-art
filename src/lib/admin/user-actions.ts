"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDb, AuditLog, Session, User } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { ROLES } from "@/lib/db/models/people";
import type { Role } from "@/lib/auth/session";
import { parseCreateUserFormData } from "./user-validation";

export type CreateUserState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function createUserAction(
  _prev: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const actor = await requireRole("ADMIN");

  const parsed = parseCreateUserFormData(formData);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { name, email, password, role } = parsed.data;

  await connectDb();

  const existing = await User.findOne({ email }).select("_id").lean();
  if (existing) {
    return {
      fieldErrors: {
        email: ["An account with that email already exists"],
      },
    };
  }

  let createdId: string;
  try {
    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role,
      emailVerifiedAt: new Date(),
    });
    createdId = String(user._id);

    await AuditLog.create({
      actor: actor.id,
      action: "user.create",
      entityType: "User",
      entityId: createdId,
      after: { name: user.name, email: user.email, role: user.role },
    });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: unknown }).code === 11000
    ) {
      return {
        fieldErrors: {
          email: ["An account with that email already exists"],
        },
      };
    }
    throw err;
  }

  revalidatePath("/admin/users");
  redirect("/admin/users");
}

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

/**
 * Removing a user.
 *
 * SOFT, not hard. A customer's id is on their orders, their reviews and
 * their certificates; deleting the row would leave those pointing at
 * nothing and the order history would stop loading. `deletedAt` is already
 * how this schema expresses "gone" — `setUserRoleAction` counts admins with
 * it — so this uses the same thing rather than inventing a second meaning.
 *
 * Their sessions are revoked in the same breath. A soft-deleted account
 * whose access token still works is not deleted in any sense that matters.
 *
 * Two guards, both the same ones role changes already carry: you cannot
 * remove yourself, and you cannot remove the last administrator — either
 * would lock the gallery out of its own admin.
 */
export async function deleteUserAction(userId: string): Promise<void> {
  const actor = await requireRole("ADMIN");

  if (!/^[a-f0-9]{24}$/i.test(userId)) return;
  if (userId === actor.id) return;

  await connectDb();

  const before = await User.findById(userId).select("name email role deletedAt").lean();
  if (!before || before.deletedAt) return;

  if (before.role === "ADMIN") {
    const admins = await User.countDocuments({ role: "ADMIN", deletedAt: null });
    if (admins <= 1) return;
  }

  await User.updateOne({ _id: userId }, { $set: { deletedAt: new Date() } });
  await Session.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  await AuditLog.create({
    actor: actor.id,
    action: "user.delete",
    entityType: "User",
    entityId: userId,
    before: { email: before.email, role: before.role, deletedAt: null },
    after: { deletedAt: new Date() },
  });

  revalidatePath("/admin/users");
}

/** Putting one back. The counterpart to the above, so a mis-click is not
 *  permanent and an account can be reinstated with its history intact. */
export async function restoreUserAction(userId: string): Promise<void> {
  const actor = await requireRole("ADMIN");
  if (!/^[a-f0-9]{24}$/i.test(userId)) return;

  await connectDb();
  const before = await User.findById(userId).select("email deletedAt").lean();
  if (!before || !before.deletedAt) return;

  await User.updateOne({ _id: userId }, { $set: { deletedAt: null } });

  await AuditLog.create({
    actor: actor.id,
    action: "user.restore",
    entityType: "User",
    entityId: userId,
    before: { deletedAt: before.deletedAt },
    after: { deletedAt: null },
  });

  revalidatePath("/admin/users");
}
