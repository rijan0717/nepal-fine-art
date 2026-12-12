"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDb, AuditLog } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import {
  INTEGRATION_GROUPS,
  integrationField,
  type IntegrationGroup,
} from "./catalogue";
import { clearIntegration, writeIntegration } from "./store";

/**
 * Entering and removing the gallery's own keys.
 *
 * ADMIN only, and audited — but the audit entry records that a key was set
 * or cleared and never what it was. An activity log that quotes a provider
 * key is a second copy of that key, in a collection built to be read.
 *
 * Saved one GROUP at a time rather than all at once. The two groups are
 * unrelated decisions made months apart, and a single Save would mean
 * touching Google credentials to change an email key.
 */

export type IntegrationActionState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Blank means "leave as it is", NOT "clear".
 *
 * This is the one rule the whole screen turns on. A secret comes back to
 * the browser masked, so the box is empty on load; if an empty box cleared
 * the key, then changing the From address would delete the API key. There
 * is a separate Remove button for clearing, which says what it does.
 */
const valueSchema = z.string().trim().max(500);

function groupById(id: string): IntegrationGroup | undefined {
  return INTEGRATION_GROUPS.find((group) => group.id === id);
}

export async function saveIntegrationAction(
  _prev: IntegrationActionState,
  formData: FormData,
): Promise<IntegrationActionState> {
  const actor = await requireRole("ADMIN");

  const group = groupById(String(formData.get("group") ?? ""));
  if (!group) return { error: "That is not something this screen can save." };

  const changed: string[] = [];
  const fieldErrors: Record<string, string[]> = {};

  for (const field of group.fields) {
    const parsed = valueSchema.safeParse(formData.get(field.key) ?? "");
    if (!parsed.success) {
      fieldErrors[field.key] = ["That value is too long to be a key."];
      continue;
    }
    if (parsed.data) changed.push(field.key);
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Some of those could not be saved.", fieldErrors };
  }

  if (changed.length === 0) {
    return { ok: "Nothing to change — every box was left blank." };
  }

  await connectDb();

  for (const key of changed) {
    await writeIntegration(key, String(formData.get(key)).trim());
  }

  await AuditLog.create({
    actor: actor.id,
    action: "integration.update",
    entityType: "Setting",
    entityId: group.id,
    // The keys that changed, never their values.
    after: { keysSet: changed },
  });

  revalidatePath("/admin/integrations");
  revalidatePath("/admin/settings");
  // The Google button is rendered from this, so the public auth pages have
  // to drop or it appears only after the cache happens to lapse.
  revalidatePath("/", "layout");

  return {
    ok:
      changed.length === 1
        ? `${integrationField(changed[0])?.label ?? "That key"} saved.`
        : "Saved.",
  };
}

export async function clearIntegrationAction(
  _prev: IntegrationActionState,
  formData: FormData,
): Promise<IntegrationActionState> {
  const actor = await requireRole("ADMIN");

  const key = String(formData.get("key") ?? "");
  const field = integrationField(key);
  if (!field) return { error: "That is not something this screen can remove." };

  await connectDb();
  await clearIntegration(key);

  await AuditLog.create({
    actor: actor.id,
    action: "integration.clear",
    entityType: "Setting",
    entityId: key,
    after: { cleared: key },
  });

  revalidatePath("/admin/integrations");
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");

  return {
    ok: `${field.label} removed.${
      process.env[field.env]
        ? ` ${field.env} is still set in the environment, so that value is now in use.`
        : ""
    }`,
  };
}
