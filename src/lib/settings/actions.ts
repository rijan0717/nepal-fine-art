"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { connectDb, AuditLog, Setting } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { SETTINGS_TAG } from "./queries";
import { SITE_SETTING_FIELDS, allSettingKeys } from "./site";

/**
 * Saving the gallery's own details.
 *
 * ADMIN rather than EDITOR. A badge is editorial judgement; the telephone
 * number on the home page is the business itself, and an editor changing it
 * is not a decision the gallery would expect to be delegated.
 *
 * Audited like every other administrative write, with the previous values
 * kept: a contact detail silently changing is exactly the kind of thing
 * somebody later needs to trace.
 */

export type SettingsActionState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Blank is allowed and meaningful: it clears the override and returns the
 * field to the message catalogue, which is how a gallery undoes a mistake
 * without having to remember what was there before.
 */
const schema = z.object({
  contactEmail: z
    .union([z.literal(""), z.email("Enter a valid email address")])
    .default(""),
  contactPhone: z.string().trim().max(40).default(""),
  contactAddress: z.string().trim().max(200).default(""),
  contactAddressNe: z.string().trim().max(200).default(""),
  contactHours: z.string().trim().max(200).default(""),
  contactHoursNe: z.string().trim().max(200).default(""),
  /**
   * Validated harder than the telephone number, because this one is not
   * read by a person. A wa.me link takes digits only, so a value that does
   * not reduce to a plausible number produces a button that opens WhatsApp
   * on an error page — and the gallery would never find out, because from
   * the admin screen it still looks like a number.
   */
  contactWhatsapp: z
    .string()
    .trim()
    .max(40)
    .default("")
    .refine(
      (value) => value === "" || /^\d{7,15}$/.test(value.replace(/\D/g, "")),
      "Enter the number in full international form, for example +977 98XXXXXXXX",
    ),
});

export async function saveSiteSettingsAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const actor = await requireRole("ADMIN");

  const raw: Record<string, unknown> = {};
  for (const key of allSettingKeys()) {
    raw[key] = (formData.get(key) as string | null)?.trim() ?? "";
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: "Some of those could not be saved.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<
        string,
        string[]
      >,
    };
  }

  await connectDb();

  const before = await Setting.find({ key: { $in: allSettingKeys() } })
    .select("key value")
    .lean<{ key: string; value: unknown }[]>();

  // One upsert per key. A cleared field is DELETED rather than stored as an
  // empty string, so "unset" has exactly one representation and the reader
  // does not have to treat "" and missing as the same thing in two places.
  const values = parsed.data as Record<string, string>;
  await Promise.all(
    allSettingKeys().map((key) =>
      values[key]
        ? Setting.updateOne(
            { key },
            { $set: { key, value: values[key] } },
            { upsert: true },
          )
        : Setting.deleteOne({ key }),
    ),
  );

  await AuditLog.create({
    actor: actor.id,
    action: "settings.update",
    entityType: "Setting",
    entityId: "site",
    before: Object.fromEntries(before.map((d) => [d.key, d.value])),
    after: values,
  });

  updateTag(SETTINGS_TAG);
  // The contact block lives on the home page, so that is what has to drop.
  revalidatePath("/", "layout");
  revalidatePath("/admin/site");

  return { ok: "Saved." };
}

/** Re-exported so the form can render the fields without a second import. */
export { SITE_SETTING_FIELDS };
