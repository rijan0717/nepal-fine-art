/**
 * The role ladder, with no dependencies.
 *
 * WHY ITS OWN FILE. `ROLES` used to live in lib/db/models/people.ts, next
 * to the schema that validates against it — which is the obvious place
 * for it right up until a client component needs the list to render a
 * dropdown. That file imports mongoose, so importing one four-string
 * array from it pulled mongoose, and through it the whole MongoDB
 * driver, into the browser bundle. The build failed on `dns`, `net`,
 * `tls`, `fs` and `child_process`, which is the driver asking for
 * Node's networking stack inside a browser.
 *
 * This file imports nothing, so it is safe on either side of the
 * client/server line. people.ts re-exports it, so the schema and every
 * existing import keep working and there is still exactly one list.
 *
 * Roles rank CUSTOMER < TRANSLATOR < EDITOR < ADMIN. TRANSLATOR is
 * separate rather than merely lower so Nepali review can be delegated
 * to someone trusted with language without also granting access to
 * orders (proposal section 5.3).
 */

export const ROLES = ["CUSTOMER", "TRANSLATOR", "EDITOR", "ADMIN"] as const;

export type Role = (typeof ROLES)[number];
