import "server-only";
import {
  connectDb,
  Artist,
  Artwork,
  AuditLog,
  Badge,
  Category,
  Certificate,
  CommissionWork,
  Inquiry,
  Order,
  Place,
  Theme,
  TranslationSuggestion,
  User,
} from "@/lib/db";
import { cmsDb } from "@/lib/cms/prisma";
import { PAGE_SIZE } from "@/lib/admin/list-params";
import {
  ACTIVITY_KINDS,
  actionFilterFor,
  canonicalEntityType,
  collectReferences,
  describeAction,
  diffChanges,
  entityHref,
  entityPhrase,
  entityTypeLabel,
  type ActivityKind,
  type Change,
  type Tone,
} from "./audit-describe";

/**
 * Reading the audit log.
 *
 * Eleven modules write to this collection — every artwork edit, bulk
 * action, taxonomy change, user role change and order transition. This
 * is the one place that reads it, and its job is to hand the page rows
 * a person can read: a sentence, a name instead of an id, labelled
 * changes instead of column keys.
 *
 * READ ONLY, DELIBERATELY. There is no action in this module and no
 * button on the screen that writes. An audit trail an administrator
 * can edit is not an audit trail, and the first thing anyone asks of
 * one is whether it could have been tampered with. Entries age out by
 * retention policy, not by hand.
 */

export type AuditEntry = {
  id: string;
  /** "moved order NFA-1042 to “Processing”" — without the actor. */
  sentence: string;
  actor: { id: string; name: string; email: string } | null;
  tone: Tone;
  kind: ActivityKind;
  entity: {
    type: string;
    label: string;
    /** The admin screen for this record, when there is one. */
    href: string | null;
  };
  changes: Change[];
  /** The raw row, for the "technical details" disclosure. */
  raw: {
    action: string;
    entityType: string;
    entityId: string | null;
    ipAddress: string | null;
  };
  createdAt: string;
};

export type AuditFilters = {
  entityType?: string;
  kind?: string;
  actorId?: string;
};

export type AuditPage = {
  entries: AuditEntry[];
  total: number;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function listAudit(
  filters: AuditFilters = {},
  page = 1,
): Promise<AuditPage> {
  await connectDb();

  const where = buildWhere(filters);
  const skip = (Math.max(1, page) - 1) * PAGE_SIZE;

  const [docs, total] = await Promise.all([
    AuditLog.find(where)
      .populate("actor", "name email")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .lean(),
    AuditLog.countDocuments(where),
  ]);

  const names = await lookupNames(docs);

  const entries = docs.map((doc: any): AuditEntry => {
    const entityType = String(doc.entityType ?? "");
    const entityId = doc.entityId ? String(doc.entityId) : null;
    const meaning = describeAction(doc.action, entityType, doc.after);
    const entityName = entityId ? names.get(entityId) : undefined;
    const phrase = entityPhrase(entityType, entityId, entityName);

    return {
      id: String(doc._id),
      sentence: meaning.phrase.replace("{entity}", phrase),
      actor: doc.actor
        ? {
            id: String(doc.actor._id),
            name: doc.actor.name ?? "Unknown",
            email: doc.actor.email ?? "",
          }
        : null,
      tone: meaning.tone,
      kind: meaning.kind,
      entity: {
        type: entityTypeLabel(entityType),
        label: entityName ?? phrase,
        href: entityHref(entityType, entityId),
      },
      changes: diffChanges(doc.before, doc.after, (id) => names.get(id)),
      raw: {
        action: doc.action,
        entityType,
        entityId,
        ipAddress: doc.ipAddress ?? null,
      },
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  });

  return { entries, total };
}

/**
 * The filters as a Mongo query.
 *
 * Every value arrives from a URL anyone can edit, so each one is checked
 * against what exists: a kind must be one of the nine, an actor must be
 * an ObjectId, an entity type is matched to the distinct values present
 * (case-insensitively, because the translation module writes both
 * `artwork` and `Artwork`).
 */
function buildWhere(filters: AuditFilters): Record<string, unknown> {
  const clauses: Record<string, unknown>[] = [];

  if (filters.entityType) {
    const wanted = canonicalEntityType(filters.entityType);
    if (/^[a-z]+$/.test(wanted)) {
      clauses.push({ entityType: { $regex: `^${wanted}$`, $options: "i" } });
    }
  }

  if (filters.kind && (ACTIVITY_KINDS as readonly string[]).includes(filters.kind)) {
    clauses.push(actionFilterFor(filters.kind as ActivityKind));
  }

  if (filters.actorId && /^[a-f0-9]{24}$/i.test(filters.actorId)) {
    clauses.push({ actor: filters.actorId });
  }

  if (clauses.length === 0) return {};
  if (clauses.length === 1) return clauses[0];
  return { $and: clauses };
}

/**
 * The distinct values present, so the filters offer only what exists.
 *
 * Types are collapsed case-insensitively and shown as plural labels.
 * People are the actors who have written at least one row, by name.
 */
export async function auditFacets(): Promise<{
  entityTypes: { value: string; label: string }[];
  actors: { id: string; name: string }[];
}> {
  await connectDb();
  const [rawTypes, rawActors] = await Promise.all([
    AuditLog.distinct("entityType"),
    AuditLog.distinct("actor"),
  ]);

  const seen = new Map<string, string>();
  for (const t of rawTypes as string[]) {
    if (!t) continue;
    const key = canonicalEntityType(t);
    if (!seen.has(key)) seen.set(key, entityTypeLabel(t));
  }
  const entityTypes = [...seen.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const actorIds = (rawActors as unknown[]).filter(Boolean).map(String);
  const users = actorIds.length
    ? await User.find({ _id: { $in: actorIds } }).select("name").lean()
    : [];
  const actors = users
    .map((u: any) => ({ id: String(u._id), name: u.name ?? "Unknown" }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { entityTypes, actors };
}

/**
 * Names for every id a page of rows mentions.
 *
 * One query per collection, not one per row. The ids are gathered from
 * the entity column and from inside the before/after snapshots (an
 * artwork's `category` is an id too), and each collection is asked once
 * for whichever of them it owns. Deleted records are included on
 * purpose: "moved the artwork “Morning in Mustang” to the bin" is
 * exactly the row where the name matters most.
 */
async function lookupNames(docs: any[]): Promise<Map<string, string>> {
  const ids = new Set<string>();
  const cmsIds = new Set<string>();

  for (const doc of docs) {
    const type = canonicalEntityType(String(doc.entityType ?? ""));
    const id = doc.entityId ? String(doc.entityId) : "";
    if (type === "post" || type === "page") {
      if (id) cmsIds.add(id);
    } else if (/^[a-f0-9]{24}$/i.test(id)) {
      ids.add(id);
    }
    for (const ref of collectReferences(doc.before, doc.after).ids) ids.add(ref);
  }

  const names = new Map<string, string>();
  if (ids.size === 0 && cmsIds.size === 0) return names;

  const list = [...ids];
  const pick = (field: string) => (rows: any[]) => {
    for (const row of rows) {
      const value = row[field];
      if (value) names.set(String(row._id), String(value));
    }
  };

  // Each lookup is wrapped so one failing collection cannot blank the
  // whole page: the log must render even when a name cannot be found.
  const safe = (p: Promise<unknown>) => p.catch(() => undefined);

  await Promise.all([
    list.length
      ? safe(Artwork.find({ _id: { $in: list } }).select("titleEn").lean().then(pick("titleEn")))
      : null,
    list.length
      ? safe(Order.find({ _id: { $in: list } }).select("orderNo").lean().then(pick("orderNo")))
      : null,
    list.length
      ? safe(User.find({ _id: { $in: list } }).select("name").lean().then(pick("name")))
      : null,
    list.length
      ? safe(Category.find({ _id: { $in: list } }).select("nameEn").lean().then(pick("nameEn")))
      : null,
    list.length
      ? safe(Place.find({ _id: { $in: list } }).select("nameEn").lean().then(pick("nameEn")))
      : null,
    list.length
      ? safe(Theme.find({ _id: { $in: list } }).select("nameEn").lean().then(pick("nameEn")))
      : null,
    list.length
      ? safe(Badge.find({ _id: { $in: list } }).select("nameEn").lean().then(pick("nameEn")))
      : null,
    list.length
      ? safe(Artist.find({ _id: { $in: list } }).select("nameEn").lean().then(pick("nameEn")))
      : null,
    list.length
      ? safe(CommissionWork.find({ _id: { $in: list } }).select("titleEn").lean().then(pick("titleEn")))
      : null,
    list.length
      ? safe(Certificate.find({ _id: { $in: list } }).select("verificationCode").lean().then(pick("verificationCode")))
      : null,
    list.length
      ? safe(
          Inquiry.find({ _id: { $in: list } })
            .select("name type")
            .lean()
            .then((rows: any[]) => {
              for (const row of rows) {
                names.set(String(row._id), `from ${row.name ?? "a visitor"}`);
              }
            }),
        )
      : null,
    list.length
      ? safe(
          TranslationSuggestion.find({ _id: { $in: list } })
            .select("field suggestion")
            .lean()
            .then((rows: any[]) => {
              for (const row of rows) {
                const text = String(row.suggestion ?? "").slice(0, 40);
                names.set(String(row._id), text ? `“${text}”` : String(row.field ?? ""));
              }
            }),
        )
      : null,
    cmsIds.size
      ? safe(
          cmsDb.post
            .findMany({ where: { id: { in: [...cmsIds] } }, select: { id: true, title: true } })
            .then((rows) => rows.forEach((r) => names.set(r.id, r.title))),
        )
      : null,
    cmsIds.size
      ? safe(
          cmsDb.page
            .findMany({ where: { id: { in: [...cmsIds] } }, select: { id: true, title: true } })
            .then((rows) => rows.forEach((r) => names.set(r.id, r.title))),
        )
      : null,
  ]);

  return names;
}
