import "server-only";
import { connectDb, AuditLog } from "@/lib/db";

/**
 * Reading the audit log, which nothing was doing.
 *
 * Eleven modules write to this collection — every artwork edit, bulk
 * action, taxonomy change, user role change and order transition — and
 * no screen read it. The cost of writing was being paid and none of
 * the benefit collected: "who changed this price, and when" was a
 * question only answerable with a database shell.
 *
 * READ ONLY, DELIBERATELY. There is no action in this module and no
 * button on the screen that writes. An audit trail an administrator
 * can edit is not an audit trail, and the first thing anyone asks of
 * one is whether it could have been tampered with. Entries age out by
 * retention policy, not by hand.
 */

export type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actor: { name: string; email: string } | null;
  /** Only the fields that actually differ, already diffed. */
  changes: { field: string; before: string; after: string }[];
  ipAddress: string | null;
  createdAt: string;
};

export type AuditFilters = {
  entityType?: string;
  action?: string;
  actorId?: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function listAudit(
  filters: AuditFilters = {},
  limit = 200,
): Promise<AuditEntry[]> {
  await connectDb();

  const where: Record<string, unknown> = {};
  if (filters.entityType) where.entityType = filters.entityType;
  if (filters.action) where.action = filters.action;
  if (filters.actorId && /^[a-f0-9]{24}$/i.test(filters.actorId)) {
    where.actor = filters.actorId;
  }

  const docs = await AuditLog.find(where)
    .populate("actor", "name email")
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 500))
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    action: doc.action,
    entityType: doc.entityType,
    entityId: doc.entityId ?? null,
    actor: doc.actor
      ? { name: doc.actor.name ?? "Unknown", email: doc.actor.email ?? "" }
      : null,
    changes: diff(doc.before, doc.after),
    ipAddress: doc.ipAddress ?? null,
    createdAt: new Date(doc.createdAt).toISOString(),
  }));
}

/** The distinct values present, so the filters offer only what exists. */
export async function auditFacets(): Promise<{
  entityTypes: string[];
  actions: string[];
}> {
  await connectDb();
  const [entityTypes, actions] = await Promise.all([
    AuditLog.distinct("entityType"),
    AuditLog.distinct("action"),
  ]);
  return {
    entityTypes: (entityTypes as string[]).filter(Boolean).sort(),
    actions: (actions as string[]).filter(Boolean).sort(),
  };
}

/**
 * What actually changed between two snapshots.
 *
 * The rows store whole `before` and `after` objects, and showing both
 * raw is how an audit log becomes unreadable — a reviewer scanning for
 * a price change should not have to compare two blobs by eye. Fields
 * that did not move are dropped.
 *
 * Values are stringified and capped: these are Mixed, so a field may
 * hold a nested object, and one long description should not push the
 * rest of the table off the screen.
 */
function diff(before: any, after: any): AuditEntry["changes"] {
  const a = before && typeof before === "object" ? before : {};
  const b = after && typeof after === "object" ? after : {};
  const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();

  const out: AuditEntry["changes"] = [];
  for (const field of fields) {
    const from = show(a[field]);
    const to = show(b[field]);
    if (from !== to) out.push({ field, before: from, after: to });
  }
  return out;
}

function show(value: unknown): string {
  if (value === undefined) return "—";
  if (value === null) return "null";
  if (typeof value === "string") return clip(value);
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return clip(JSON.stringify(value));
  } catch {
    return "(unreadable)";
  }
}

function clip(s: string): string {
  return s.length > 120 ? `${s.slice(0, 120)}…` : s;
}
