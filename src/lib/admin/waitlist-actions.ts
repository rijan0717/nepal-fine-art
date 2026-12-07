"use server";

import { revalidatePath } from "next/cache";
import { connectDb, Waitlist } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

/**
 * Marking a waitlist entry contacted, or putting it back.
 *
 * `notifiedAt` is a timestamp rather than a boolean because the useful
 * question is not "have we told them" but "how long ago" — somebody
 * contacted eight months ago about a theme is worth contacting again,
 * and a flag cannot say that.
 *
 * Reversible on purpose. Marking the wrong row is the likeliest
 * mistake on this screen, and the fix should not be a database query.
 */
export async function markWaitlistNotifiedAction(
  formData: FormData,
): Promise<void> {
  await requireRole("EDITOR");

  const id = String(formData.get("id") ?? "");
  if (!/^[a-f0-9]{24}$/i.test(id)) return;

  const undo = formData.get("undo") === "1";

  await connectDb();
  await Waitlist.findByIdAndUpdate(id, {
    $set: { notifiedAt: undo ? null : new Date() },
  });

  revalidatePath("/admin/waitlist");
}

/**
 * Removing an entry.
 *
 * Kept because someone will ask to be taken off the list, and honouring
 * that has to be possible from the screen rather than by hand.
 */
export async function deleteWaitlistEntryAction(
  formData: FormData,
): Promise<void> {
  await requireRole("EDITOR");

  const id = String(formData.get("id") ?? "");
  if (!/^[a-f0-9]{24}$/i.test(id)) return;

  await connectDb();
  await Waitlist.findByIdAndDelete(id);

  revalidatePath("/admin/waitlist");
}
