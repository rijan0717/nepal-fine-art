import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb, Setting } from "@/lib/db";
import { allSettingKeys, type SiteSettings } from "./site";

/**
 * Reading the gallery's own settings.
 *
 * Cached and tagged like the catalogue queries, because the contact block
 * sits on the home page — the most-requested, most-cached page on the site.
 * `updateTag(SETTINGS_TAG)` in the save action is what drops it, so a
 * corrected telephone number appears immediately rather than when the cache
 * happens to lapse.
 */

export const SETTINGS_TAG = "settings";

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Setting.find({ key: { $in: allSettingKeys() } })
    .select("key value")
    .lean<{ key: string; value: unknown }[]>();

  const settings: SiteSettings = {};
  for (const doc of docs) {
    // Anything that is not usable text is treated as unset, so a value
    // written by hand at a mongosh prompt cannot render "[object Object]"
    // where the gallery's address should be.
    if (typeof doc.value === "string" && doc.value.trim()) {
      settings[doc.key] = doc.value.trim();
    }
  }
  return settings;
}
