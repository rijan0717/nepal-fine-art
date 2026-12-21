/**
 * Turning an audit row into something a person can read.
 *
 * The rows are written by eleven modules for the machine's benefit:
 * `order.processing`, `compareAtNpr`, `6b10038f29eaf49265d38526`,
 * `2026-12-14T09:41:40.580Z`. None of that is a sentence. This module is
 * the dictionary between the two — action codes become verbs, field keys
 * become labels, values become words — and it is pure so that it can be
 * tested without a database.
 *
 * Looking names up (which artwork is `…d38526`?) needs the database and
 * lives in `audit.ts`. This module only receives a `names` map and uses
 * it when it can.
 *
 * Nothing here is clever about unknown input. An action nobody has
 * catalogued still gets a readable fallback, because the log must never
 * refuse to show a row — that is the one thing an audit trail must not
 * do.
 */

/* ------------------------------------------------------------------ */
/* Kinds of activity                                                   */
/* ------------------------------------------------------------------ */

/**
 * The buckets the "Activity" filter offers.
 *
 * Forty-odd action codes collapse into nine things a person might be
 * looking for. "Who deleted something?" is a question; "show me
 * `artwork.image.remove`" is not.
 */
export const ACTIVITY_KINDS = [
  "created",
  "edited",
  "deleted",
  "restored",
  "status",
  "media",
  "translation",
  "settings",
  "users",
] as const;

export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const ACTIVITY_KIND_LABEL: Record<ActivityKind, string> = {
  created: "Things added",
  edited: "Things edited",
  deleted: "Things deleted or archived",
  restored: "Things restored",
  status: "Status changes",
  media: "Images and audio",
  translation: "Translations",
  settings: "Settings and keys",
  users: "Users and roles",
};

/** How a row should look at a glance. */
export type Tone = "neutral" | "good" | "warn" | "bad";

/* ------------------------------------------------------------------ */
/* Entity types                                                        */
/* ------------------------------------------------------------------ */

/**
 * What the `entityType` column calls things, and what a person calls
 * them. The translation module writes some rows with a lower-case kind
 * (`artwork`) and others with the label (`Artwork`), so everything is
 * matched case-insensitively.
 */
const ENTITY_NOUN: Record<string, string> = {
  artwork: "artwork",
  order: "order",
  user: "user",
  category: "category",
  place: "place",
  theme: "theme",
  badge: "badge",
  artist: "artist",
  post: "blog post",
  page: "page",
  inquiry: "enquiry",
  review: "review",
  commission: "commission",
  commissionwork: "commission",
  certificate: "certificate",
  translationsuggestion: "translation suggestion",
  setting: "settings",
};

/** `Artwork`, `artwork` and `CommissionWork` all become one key. */
export function canonicalEntityType(entityType: string): string {
  return entityType.trim().toLowerCase();
}

export function entityNoun(entityType: string): string {
  const key = canonicalEntityType(entityType);
  return ENTITY_NOUN[key] ?? humaniseKey(entityType).toLowerCase();
}

/** "Artworks", "Enquiries" — for the Type filter. */
export function entityTypeLabel(entityType: string): string {
  const noun = entityNoun(entityType);
  if (noun === "settings") return "Settings";
  const plural = noun.endsWith("y")
    ? `${noun.slice(0, -1)}ies`
    : noun.endsWith("s")
      ? noun
      : `${noun}s`;
  return plural.charAt(0).toUpperCase() + plural.slice(1);
}

/**
 * Where "open" should go for a given record. Null when there is no page
 * for one record of that kind — a category lives on the catalogue
 * screen, not on a page of its own.
 */
export function entityHref(
  entityType: string,
  entityId: string | null,
): string | null {
  const key = canonicalEntityType(entityType);
  const id = entityId ?? "";
  const isObjectId = /^[a-f0-9]{24}$/i.test(id);

  switch (key) {
    case "artwork":
      return isObjectId ? `/admin/artworks/${id}` : "/admin/artworks";
    case "order":
      return isObjectId ? `/admin/orders/${id}` : "/admin/orders";
    case "user":
      return isObjectId ? `/admin/users/${id}` : "/admin/users";
    case "commission":
    case "commissionwork":
      return isObjectId ? `/admin/commissions/${id}` : "/admin/commissions";
    case "post":
      return id ? `/admin/posts/${id}` : "/admin/posts";
    case "page":
      return id ? `/admin/pages/${id}` : "/admin/pages";
    case "category":
    case "place":
    case "theme":
      return "/admin/catalogue";
    case "badge":
      return "/admin/badges";
    case "artist":
      return "/admin/artists";
    case "inquiry":
      return "/admin/enquiries";
    case "review":
      return "/admin/reviews";
    case "certificate":
      return "/admin/certificates";
    case "translationsuggestion":
      return "/admin/suggestions";
    case "setting":
      return id === "site" ? "/admin/site" : "/admin/integrations";
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export type ActionMeaning = {
  kind: ActivityKind;
  tone: Tone;
  /**
   * The sentence, without the actor. `{entity}` is replaced with the
   * record's name in quotes (or the noun alone when the name is not
   * known). Written in the past tense because the log is history.
   */
  phrase: string;
};

const STATUS_WORDS: Record<string, string> = {
  PLACED: "Placed",
  PAYMENT_CONFIRMED: "Payment confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
  PENDING: "Pending",
  AWAITING_VERIFICATION: "Awaiting verification",
  CONFIRMED: "Confirmed",
  FAILED: "Failed",
  NEW: "New",
  IN_PROGRESS: "In progress",
  QUOTED: "Quoted",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  CLOSED: "Closed",
  REJECTED: "Rejected",
  APPROVED: "Approved",
  DRAFT: "Draft",
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  SOLD: "Sold",
  ARCHIVED: "Archived",
  PUBLISHED: "Published",
  TRANSLATED: "Translated",
  REVIEWED: "Reviewed",
  ADMIN: "Admin",
  EDITOR: "Editor",
  TRANSLATOR: "Translator",
  CUSTOMER: "Customer",
  ORIGINAL: "Original",
  PRINT: "Print",
  AUTO: "Automatic",
  PORTRAIT: "Portrait",
  LANDSCAPE: "Landscape",
  SQUARE: "Square",
  PRICE_REQUEST: "Price request",
  OFFER: "Offer",
  COMMISSION: "Commission",
  GENERAL: "General",
};

/** `PAYMENT_CONFIRMED` → "Payment confirmed"; `foo_bar` → "Foo bar". */
export function statusWord(code: string): string {
  if (STATUS_WORDS[code]) return STATUS_WORDS[code];
  const words = code.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const BAD_STATUSES = new Set(["CANCELLED", "REFUNDED", "RETURNED", "FAILED", "DECLINED", "REJECTED"]);
const GOOD_STATUSES = new Set(["PAYMENT_CONFIRMED", "DELIVERED", "ACCEPTED", "APPROVED", "CONFIRMED", "PUBLISHED"]);

/**
 * What an action code means.
 *
 * The exact codes are listed first; the patterned ones (`order.<status>`,
 * `<kind>.translate`, `artwork.bulk.<verb>`) are matched after. Anything
 * else gets a generic sentence built from the code itself, so a new
 * module that starts writing rows tomorrow still reads tolerably.
 */
export function describeAction(
  action: string,
  entityType: string,
  after?: Record<string, unknown> | null,
): ActionMeaning {
  const noun = entityNoun(entityType);
  const exact = EXACT[action];
  if (exact) return exact(noun);

  const parts = action.split(".");

  // order.processing, order.shipped, …
  if (parts[0] === "order" && parts.length === 2) {
    const status = String(after?.status ?? parts[1].toUpperCase());
    return {
      kind: "status",
      tone: BAD_STATUSES.has(status) ? "bad" : GOOD_STATUSES.has(status) ? "good" : "neutral",
      phrase: `moved {entity} to “${statusWord(status)}”`,
    };
  }

  // inquiry.in_progress, inquiry.quoted, …
  if (parts[0] === "inquiry" && parts.length === 2) {
    const status = String(after?.status ?? parts[1].toUpperCase());
    return {
      kind: "status",
      tone: BAD_STATUSES.has(status) ? "bad" : GOOD_STATUSES.has(status) ? "good" : "neutral",
      phrase: `marked {entity} as “${statusWord(status)}”`,
    };
  }

  // artwork.bulk.publish, artwork.bulk.mark-sold, post.bulk.hide
  if (parts[1] === "bulk" && parts[2]) {
    const verb = parts[2].replace(/-/g, " ");
    const past = BULK_PAST[verb] ?? `${verb} (bulk)`;
    const meaning = BULK_MEANING[verb] ?? { kind: "edited", tone: "neutral" };
    return { ...meaning, phrase: `${past} {entity} as part of a bulk action` };
  }

  // artwork.translate, commission.translation.review, theme.translation.suggestion.accept
  if (parts[1] === "translate") {
    return { kind: "translation", tone: "neutral", phrase: "translated {entity}" };
  }
  if (parts[1] === "translation") {
    if (parts[2] === "review") {
      return { kind: "translation", tone: "good", phrase: "approved the translation of {entity}" };
    }
    if (parts[2] === "suggestion" && parts[3] === "accept") {
      return { kind: "translation", tone: "good", phrase: "accepted a visitor's suggested translation for {entity}" };
    }
    return { kind: "translation", tone: "neutral", phrase: "changed the translation of {entity}" };
  }

  // category.create, place.update, theme.delete — and anything else of the
  // shape <thing>.<verb>.
  const last = parts[parts.length - 1];
  const generic = GENERIC_VERB[last];
  if (generic) return generic(noun);

  return {
    kind: "edited",
    tone: "neutral",
    phrase: `${humaniseKey(parts.slice(1).join(" ") || action).toLowerCase()} {entity}`,
  };
}

type Meaning = (noun: string) => ActionMeaning;

const created: Meaning = () => ({ kind: "created", tone: "good", phrase: "added {entity}" });
const edited: Meaning = () => ({ kind: "edited", tone: "neutral", phrase: "edited {entity}" });
const deleted: Meaning = () => ({ kind: "deleted", tone: "bad", phrase: "deleted {entity}" });
const restored: Meaning = () => ({ kind: "restored", tone: "good", phrase: "restored {entity}" });

const GENERIC_VERB: Record<string, Meaning> = {
  create: created,
  update: edited,
  delete: deleted,
  restore: restored,
  remove: () => ({ kind: "deleted", tone: "bad", phrase: "removed {entity}" }),
  add: created,
};

const EXACT: Record<string, Meaning> = {
  "artwork.create": created,
  "artwork.update": edited,
  "artwork.delete": () => ({ kind: "deleted", tone: "bad", phrase: "moved {entity} to the bin" }),
  "artwork.restore": restored,
  "artwork.image.upload": () => ({ kind: "media", tone: "neutral", phrase: "uploaded an image to {entity}" }),
  "artwork.image.attach": () => ({ kind: "media", tone: "neutral", phrase: "attached an image from the library to {entity}" }),
  "artwork.image.remove": () => ({ kind: "media", tone: "warn", phrase: "removed an image from {entity}" }),
  "artwork.audio.upload": () => ({ kind: "media", tone: "neutral", phrase: "uploaded an audio narration for {entity}" }),
  "artwork.audio.remove": () => ({ kind: "media", tone: "warn", phrase: "removed the audio narration from {entity}" }),

  "order.trash": () => ({ kind: "deleted", tone: "bad", phrase: "moved {entity} to the bin" }),
  "order.restore": () => ({ kind: "restored", tone: "good", phrase: "restored {entity} from the bin" }),

  "user.create": () => ({ kind: "users", tone: "good", phrase: "created the account for {entity}" }),
  "user.delete": () => ({ kind: "users", tone: "bad", phrase: "deactivated the account for {entity}" }),
  "user.restore": () => ({ kind: "users", tone: "good", phrase: "reactivated the account for {entity}" }),
  "user.role.change": () => ({ kind: "users", tone: "warn", phrase: "changed the role of {entity}" }),

  "category.image.update": () => ({ kind: "media", tone: "neutral", phrase: "changed the cover image of {entity}" }),

  "badge.create": created,
  "badge.update": edited,
  "badge.delete": deleted,

  "artist.create": created,
  "artist.update": edited,
  "artist.delete": deleted,
  "artist.reorder": () => ({ kind: "edited", tone: "neutral", phrase: "reordered the artists" }),
  "artist.photo.upload": () => ({ kind: "media", tone: "neutral", phrase: "uploaded a photo for {entity}" }),
  "artist.photo.remove": () => ({ kind: "media", tone: "warn", phrase: "removed the photo of {entity}" }),
  "artist.exhibition.add": () => ({ kind: "edited", tone: "neutral", phrase: "added an exhibition to {entity}" }),
  "artist.exhibition.remove": () => ({ kind: "edited", tone: "warn", phrase: "removed an exhibition from {entity}" }),

  "inquiry.delete": deleted,
  "review.delete": deleted,
  "suggestion.delete": () => ({ kind: "translation", tone: "bad", phrase: "deleted {entity}" }),

  "certificate.revoke": () => ({ kind: "status", tone: "bad", phrase: "revoked {entity}" }),
  "certificate.restore": () => ({ kind: "status", tone: "good", phrase: "reinstated {entity}" }),
  "certificate.delete": deleted,

  "commission.create": created,
  "commission.update": edited,
  "commission.delete": deleted,
  "commission.image.add": () => ({ kind: "media", tone: "neutral", phrase: "added an image to {entity}" }),
  "commission.image.remove": () => ({ kind: "media", tone: "warn", phrase: "removed an image from {entity}" }),

  "settings.update": () => ({ kind: "settings", tone: "neutral", phrase: "updated the gallery details" }),
  "integration.update": () => ({ kind: "settings", tone: "warn", phrase: "updated the {entity} keys" }),
  "integration.clear": () => ({ kind: "settings", tone: "bad", phrase: "cleared the {entity} keys" }),
};

const BULK_PAST: Record<string, string> = {
  publish: "published",
  hide: "hid",
  unpublish: "unpublished",
  "mark sold": "marked as sold",
  archive: "archived",
};

const BULK_MEANING: Record<string, { kind: ActivityKind; tone: Tone }> = {
  publish: { kind: "status", tone: "good" },
  hide: { kind: "status", tone: "warn" },
  unpublish: { kind: "status", tone: "warn" },
  "mark sold": { kind: "status", tone: "neutral" },
  archive: { kind: "deleted", tone: "bad" },
};

/**
 * The Mongo query for one activity kind: which action codes belong to it.
 *
 * Built from the same tables the describer uses, so the filter and the
 * sentence can never disagree about what a row is. Patterned codes are
 * matched with regular expressions.
 */
export function actionFilterFor(kind: ActivityKind): Record<string, unknown> {
  const exact = Object.entries(EXACT)
    .filter(([, meaning]) => meaning("x").kind === kind)
    .map(([code]) => code);
  const generic = Object.entries(GENERIC_VERB)
    .filter(([, meaning]) => meaning("x").kind === kind)
    .map(([verb]) => verb);

  const patterns: string[] = [];
  if (kind === "status") {
    patterns.push("^order\\.(?!trash$|restore$)[a-z_]+$", "^inquiry\\.(?!delete$)[a-z_]+$");
    for (const [verb, meaning] of Object.entries(BULK_MEANING)) {
      if (meaning.kind === "status") patterns.push(`\\.bulk\\.${verb.replace(/\s/g, "-")}$`);
    }
  }
  if (kind === "deleted") {
    for (const [verb, meaning] of Object.entries(BULK_MEANING)) {
      if (meaning.kind === "deleted") patterns.push(`\\.bulk\\.${verb.replace(/\s/g, "-")}$`);
    }
  }
  if (kind === "translation") {
    patterns.push("\\.translate$", "\\.translation\\.");
  }
  if (generic.length > 0) {
    patterns.push(`\\.(${generic.join("|")})$`);
  }

  const or: Record<string, unknown>[] = [];
  if (exact.length > 0) or.push({ action: { $in: exact } });
  for (const pattern of patterns) or.push({ action: { $regex: pattern } });
  return or.length === 1 ? or[0] : { $or: or };
}

/* ------------------------------------------------------------------ */
/* Fields                                                              */
/* ------------------------------------------------------------------ */

/**
 * Columns that change on every write and tell a reader nothing, and
 * columns that must never be shown even if they somehow reach a row.
 */
const HIDDEN_FIELDS = new Set([
  "_id",
  "id",
  "__v",
  "createdAt",
  "updatedAt",
  "passwordHash",
  "trackingTokenHash",
  "ipHash",
  "palette", // derived from the images; never edited by hand
]);

const FIELD_LABEL: Record<string, string> = {
  status: "Status",
  paymentStatus: "Payment status",
  role: "Role",
  name: "Name",
  email: "Email",
  title: "Title",
  slug: "Web address",
  type: "Type",
  orientation: "Orientation",
  physicalLocation: "Where it is kept",
  widthCm: "Width (cm)",
  heightCm: "Height (cm)",
  depthCm: "Depth (cm)",
  year: "Year",
  priceNpr: "Price",
  compareAtNpr: "Was-price (shown struck through)",
  quantity: "Quantity",
  editionTotal: "Edition size",
  artist: "Artist",
  category: "Category",
  place: "Place",
  themes: "Themes",
  badges: "Badges",
  featured: "Featured on the home page",
  featuredPosition: "Position on the home page",
  publishedAt: "Published",
  deletedAt: "In the bin",
  revokedAt: "Revoked",
  coverImageUrl: "Cover image",
  photoUrl: "Photo",
  position: "Order in the list",
  parent: "Parent category",
  tone: "Colour",
  published: "Published",
  translationStatus: "Translation status",
  courier: "Courier",
  trackingNo: "Tracking number",
  mediaId: "Image",
  bytes: "File size",
  width: "Width (px)",
  height: "Height (px)",
  keysSet: "Keys entered",
  order: "New order",
  province: "Province",
  district: "District",
  latitude: "Latitude",
  longitude: "Longitude",
  kind: "Kind",
  weeksTaken: "Weeks taken",
  socialLinks: "Social links",
  exhibitions: "Exhibitions",
  images: "Images",
  audio: "Audio narration",
  marketingConsent: "Marketing consent",
  preferredLocale: "Preferred language",
  locale: "Language",
  emailVerifiedAt: "Email verified",
  rating: "Rating",
  body: "Text",
  placement: "Shown on",
  verificationCode: "Certificate code",
  issuedAt: "Issued",
  message: "Message",
  phone: "Phone",
  budgetNpr: "Budget",
  offerNpr: "Offer",
  quoteNpr: "Quote",
  deadline: "Deadline",
  suggestion: "Suggested text",
  sourceText: "Original text",
  field: "Field",
};

/** `compareAtNpr` → "Was-price"; `storyNe` → "Story (Nepali)"; `fooBar` → "Foo bar". */
export function fieldLabel(field: string): string {
  if (FIELD_LABEL[field]) return FIELD_LABEL[field];

  const lang = /^(.*?)(En|Ne)$/.exec(field);
  if (lang) {
    const base = FIELD_LABEL[lang[1]] ?? humaniseKey(lang[1]);
    return `${base} (${lang[2] === "En" ? "English" : "Nepali"})`;
  }

  if (field.endsWith("Npr")) return humaniseKey(field.slice(0, -3));
  if (field.endsWith("Cm")) return `${humaniseKey(field.slice(0, -2))} (cm)`;
  if (field.endsWith("At")) return humaniseKey(field.slice(0, -2));
  return humaniseKey(field);
}

/** `featuredPosition` → "Featured position"; `cover_image_url` → "Cover image url". */
export function humaniseKey(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* ------------------------------------------------------------------ */
/* Values                                                              */
/* ------------------------------------------------------------------ */

export type NameLookup = (id: string) => string | undefined;

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const UPPER_CODE = /^[A-Z][A-Z_]*$/;

const MAX_TEXT = 140;

const FLAG_DATES = new Set(["deletedAt", "publishedAt", "revokedAt", "emailVerifiedAt"]);

/** Nepali rupees, grouped the way a Nepali reader expects: रु 1,25,000. */
export function formatNpr(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = String(Math.abs(rounded));
  if (digits.length <= 3) return `${sign}NPR ${digits}`;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${sign}NPR ${rest},${last3}`;
}

export function formatWhen(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * One value, as words.
 *
 * The field name decides a lot: a number under `priceNpr` is money, a
 * string under `category` is a record to look up, a date under
 * `deletedAt` means "yes, in the bin" rather than the timestamp itself
 * (the timestamp is on the row already).
 */
export function describeValue(
  field: string,
  value: unknown,
  names: NameLookup = () => undefined,
): string {
  // `deletedAt`, `publishedAt`, `revokedAt`: the question is whether, not
  // when. The row carries the when. So these read as Yes / No.
  if (FLAG_DATES.has(field)) {
    return value === undefined || value === null || value === "" ? "No" : "Yes";
  }

  if (value === undefined || value === null || value === "") return "empty";

  if (typeof value === "boolean") return value ? "Yes" : "No";

  if (typeof value === "number") {
    if (field.endsWith("Npr")) return formatNpr(value);
    if (field === "bytes") return formatBytes(value);
    if (field === "rating") return `${value} / 5`;
    return String(value);
  }

  if (value instanceof Date) return formatWhen(value);

  if (typeof value === "string") {
    if (OBJECT_ID.test(value)) return names(value) ?? `#${value.slice(-6)}`;
    if (ISO_DATE.test(value)) return formatWhen(value);
    if (UPPER_CODE.test(value) && value.length > 1) return statusWord(value);
    if (field === "locale" || field === "preferredLocale") {
      return value === "ne" ? "Nepali" : value === "en" ? "English" : value;
    }
    return clip(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "none";
    if (value.every((v) => typeof v === "string")) {
      const words = (value as string[]).map((v) => describeValue(field, v, names));
      return words.length > 6
        ? `${words.slice(0, 6).join(", ")} and ${words.length - 6} more`
        : words.join(", ");
    }
    return value.length === 1 ? "1 item" : `${value.length} items`;
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "empty";
    // A small object reads fine as "a: b, c: d"; a big one does not.
    if (entries.length <= 4) {
      return clip(
        entries
          .map(([k, v]) => `${fieldLabel(k).toLowerCase()}: ${describeValue(k, v, names)}`)
          .join(", "),
      );
    }
    return `${entries.length} fields`;
  }

  return clip(String(value));
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function clip(s: string): string {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > MAX_TEXT ? `${flat.slice(0, MAX_TEXT)}…` : flat;
}

/* ------------------------------------------------------------------ */
/* Diffing                                                             */
/* ------------------------------------------------------------------ */

export type Change = {
  field: string;
  label: string;
  before: string;
  after: string;
};

/**
 * Only what a person would call a change.
 *
 * Two kinds of noise are dropped. Fields that are the same on both
 * sides, obviously. Less obviously, fields that were *absent* before
 * and are now at their resting value — `badges: — → []`,
 * `featured: — → false`. Those appear when a record created before a
 * column existed is saved for the first time afterwards; nobody chose
 * them, and listing eight of them hides the one price change that
 * someone did choose.
 */
export function diffChanges(
  before: unknown,
  after: unknown,
  names: NameLookup = () => undefined,
): Change[] {
  const a = isRecord(before) ? before : {};
  const b = isRecord(after) ? after : {};
  const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();

  const out: Change[] = [];
  for (const field of fields) {
    if (HIDDEN_FIELDS.has(field)) continue;
    const from = a[field];
    const to = b[field];
    if (sameValue(from, to)) continue;
    if (!(field in a) && isRestingValue(to)) continue;

    out.push({
      field,
      label: fieldLabel(field),
      before: describeValue(field, from, names),
      after: describeValue(field, to, names),
    });
  }
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sameValue(x: unknown, y: unknown): boolean {
  if (x === y) return true;
  if (x instanceof Date || y instanceof Date) {
    return new Date(x as string).getTime() === new Date(y as string).getTime();
  }
  try {
    return JSON.stringify(x) === JSON.stringify(y);
  } catch {
    return false;
  }
}

function isRestingValue(value: unknown): boolean {
  if (value === undefined || value === null || value === "" || value === false || value === 0) {
    return true;
  }
  if (Array.isArray(value)) return value.length === 0;
  if (isRecord(value)) return Object.keys(value).length === 0;
  return false;
}

/**
 * Which values in a row are references to other records, so the caller
 * can look their names up before describing. Keyed by what kind of
 * record each id points at.
 */
export function collectReferences(
  before: unknown,
  after: unknown,
): { ids: string[] } {
  const ids = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value === "string" && OBJECT_ID.test(value)) ids.add(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (isRecord(value)) Object.values(value).forEach(visit);
  };
  visit(before);
  visit(after);
  return { ids: [...ids] };
}

/* ------------------------------------------------------------------ */
/* The whole sentence                                                  */
/* ------------------------------------------------------------------ */

/**
 * "Gallery Admin moved order #NFA-1042 to “Processing”."
 *
 * The name of the record goes in quotes when it is a title someone
 * typed, and bare when it is a code (an order number, a certificate
 * code). `{entity}` with no name known falls back to "the artwork", "an
 * order" — never to a hex id.
 */
export function entityPhrase(
  entityType: string,
  entityId: string | null,
  name: string | undefined,
): string {
  const noun = entityNoun(entityType);
  const key = canonicalEntityType(entityType);

  if (key === "setting") {
    if (entityId === "email") return "email";
    if (entityId === "google") return "Google sign-in";
    return "site";
  }
  if (entityId === "roster") return "the artist list";

  if (!name) {
    return entityId ? `${article(noun)} ${noun} (#${entityId.slice(-6)})` : `${article(noun)} ${noun}`;
  }
  if (key === "order" || key === "certificate") return `${noun} ${name}`;
  if (key === "user") return `${name}`;
  return `the ${noun} “${name}”`;
}

function article(noun: string): string {
  return /^[aeiou]/i.test(noun) ? "an" : "a";
}
