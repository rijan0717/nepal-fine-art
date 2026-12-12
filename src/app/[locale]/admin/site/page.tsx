import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth/guards";
import { getSiteSettings } from "@/lib/settings/queries";
import { SITE_SETTING_FIELDS } from "@/lib/settings/site";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";

export const metadata = { title: "Gallery details", robots: { index: false } };

/**
 * The gallery's own contact details.
 *
 * Separate from `/admin/settings`, which reports system status and edits
 * nothing. This screen is the opposite: it holds the handful of facts about
 * the business that appear on the public site, and nothing about the
 * software.
 *
 * ADMIN only — see the note on `saveSiteSettingsAction`.
 */
export default async function AdminSitePage() {
  await requireRole("ADMIN");

  const [values, en, ne] = await Promise.all([
    getSiteSettings(),
    getTranslations({ locale: "en", namespace: "contact" }),
    getTranslations({ locale: "ne", namespace: "contact" }),
  ]);

  // What each field renders when it is left unset, shown as the placeholder
  // so an empty box is never a mystery.
  const fallbacks: Record<string, string> = {};
  for (const field of SITE_SETTING_FIELDS) {
    // Not every field has one: a blank WhatsApp number renders no button
    // rather than a built-in wording, so there is nothing to preview.
    if (!field.fallback) continue;
    fallbacks[field.key] = en(field.fallback);
    if (field.translatable) fallbacks[`${field.key}Ne`] = ne(field.fallback);
  }

  return (
    <div className="max-w-6xl">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Gallery details</h1>
        <p className="text-ink-muted mt-1 max-w-2xl">
          The address, telephone number and viewing hours shown on the home
          page. These were built into the site and could only be changed by a
          developer; they are yours now.
        </p>
      </div>

      <SiteSettingsForm values={values} fallbacks={fallbacks} />
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
