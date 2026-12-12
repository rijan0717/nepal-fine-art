/**
 * The site settings the gallery owns.
 *
 * Pure: no database, no `server-only`, so the admin form and the public
 * pages can both read the field list without pulling a query layer into a
 * browser bundle — the same split as `media/constants.ts`.
 *
 * WHY THESE LIVE IN THE DATABASE
 *
 * The contact block shipped as message-catalogue strings, which meant the
 * gallery's own telephone number could only be changed by a developer
 * editing JSON and redeploying. It went live reading "hello@example.com"
 * and "+977 1 000 0000". A detail that is wrong on the page and cannot be
 * corrected by the people whose detail it is belongs in a record, not in
 * the source.
 *
 * The message catalogues stay as the FALLBACK rather than being deleted.
 * An empty settings collection — a fresh environment, a restored backup —
 * then renders the same page it always did instead of a row of blanks.
 */

export const SITE_SETTING_FIELDS = [
  {
    key: "contactEmail",
    label: "Email address",
    hint: "Shown on the home page and used for the mailto link.",
    type: "email",
    /** The catalogue key this falls back to when unset. */
    fallback: "emailValue",
    translatable: false,
  },
  {
    key: "contactPhone",
    label: "Telephone",
    hint: "Written as it should be read. The tel: link strips the spaces.",
    type: "tel",
    fallback: "phoneValue",
    translatable: false,
  },
  {
    key: "contactAddress",
    label: "Studio address",
    hint: "One line. The street, the city, the country.",
    type: "text",
    fallback: "addressValue",
    translatable: true,
  },
  {
    key: "contactHours",
    label: "Viewing hours",
    hint: "When someone may come and see the work.",
    type: "text",
    fallback: "hoursValue",
    translatable: true,
  },
  {
    key: "contactWhatsapp",
    label: "WhatsApp number",
    /**
     * The only field here with no catalogue fallback, and deliberately so.
     * An address printed slightly wrong is a nuisance; a chat button that
     * opens a conversation with a number the gallery does not own means a
     * stranger reading enquiries about work they are not selling. Unset
     * renders no button at all.
     */
    hint: "Full international form — +977 98XXXXXXXX. Shows a WhatsApp button on every artwork page. Blank hides it.",
    type: "tel",
    fallback: null,
    translatable: false,
  },
] as const;

export type SiteSettingField = (typeof SITE_SETTING_FIELDS)[number];
export type SiteSettingKey = SiteSettingField["key"];

/**
 * One stored value per field, and a second for the Nepali of anything
 * translatable — `contactAddress` and `contactAddressNe`.
 *
 * A suffix rather than a nested object because the collection is a flat
 * key/value store, and because it matches the `nameEn`/`nameNe` convention
 * every other translatable record in this schema already uses.
 */
export type SiteSettings = Record<string, string>;

/** The stored key for a field in one locale. */
export function settingKeyFor(
  field: SiteSettingField,
  locale: "en" | "ne",
): string {
  if (!field.translatable || locale === "en") return field.key;
  return `${field.key}Ne`;
}

/** Every key the settings screen writes, in order. */
export function allSettingKeys(): string[] {
  return SITE_SETTING_FIELDS.flatMap((field) =>
    field.translatable ? [field.key, `${field.key}Ne`] : [field.key],
  );
}
