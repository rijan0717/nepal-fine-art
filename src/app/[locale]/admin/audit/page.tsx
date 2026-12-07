import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { auditFacets, listAudit } from "@/lib/admin/audit";

export const metadata = { title: "Activity log", robots: { index: false } };

/**
 * Who changed what, and when.
 *
 * Eleven modules have been writing to this collection and nothing read
 * it. The write cost was already being paid; this collects the
 * benefit.
 *
 * ADMIN ONLY, not EDITOR. The other admin screens show the gallery's
 * own content; this one shows what every colleague has done, including
 * IP addresses. That is a different kind of access and belongs with
 * whoever is accountable for the shop, not with everyone who can edit
 * a caption.
 *
 * READ ONLY. There is deliberately no button here that writes: a log
 * an administrator can edit answers no question worth asking.
 */
export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entityType?: string; action?: string }>;
}) {
  await requireRole("ADMIN");

  const { entityType, action } = await searchParams;
  const [entries, facets] = await Promise.all([
    listAudit({ entityType, action }),
    auditFacets(),
  ]);

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl text-ink mb-1">Activity log</h1>
        <p className="text-sm text-ink-muted">
          Every recorded change, newest first. Read only — nothing on this
          screen writes, because a log that can be edited answers nothing.
        </p>
      </header>

      {(facets.entityTypes.length > 0 || facets.actions.length > 0) && (
        <div className="mb-6 space-y-3">
          <Facets
            label="Type"
            param="entityType"
            current={entityType}
            values={facets.entityTypes}
            other={action ? `action=${action}` : ""}
          />
          <Facets
            label="Action"
            param="action"
            current={action}
            values={facets.actions}
            other={entityType ? `entityType=${entityType}` : ""}
          />
        </div>
      )}

      {entries.length === 0 ? (
        <p className="border border-line bg-paper px-6 py-16 text-center text-ink-muted">
          Nothing recorded yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => (
            <li key={entry.id} className="border border-line bg-paper p-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <code className="text-sm text-ink">{entry.action}</code>
                <span className="text-xs text-ink-faint">
                  {entry.entityType}
                  {entry.entityId ? ` · ${entry.entityId.slice(-6)}` : ""}
                </span>
                <span className="text-sm text-ink-muted">
                  {entry.actor ? entry.actor.name : "system"}
                </span>
                {entry.ipAddress && (
                  <span className="text-xs text-ink-faint">
                    {entry.ipAddress}
                  </span>
                )}
                <time
                  dateTime={entry.createdAt}
                  className="ml-auto text-xs text-ink-faint tabular-nums"
                >
                  {new Date(entry.createdAt).toLocaleString("en-GB")}
                </time>
              </div>

              {entry.changes.length > 0 && (
                /* Only the fields that moved. Showing the whole before
                   and after is how an audit log becomes unreadable. */
                <dl className="mt-3 grid gap-x-4 gap-y-1 border-t border-line pt-3 text-xs sm:grid-cols-[auto_1fr]">
                  {entry.changes.map((change) => (
                    <div
                      key={change.field}
                      className="contents"
                    >
                      <dt className="text-ink-faint">{change.field}</dt>
                      <dd className="text-ink-muted">
                        <span className="line-through opacity-60">
                          {change.before}
                        </span>
                        <span aria-hidden="true"> → </span>
                        <span className="text-ink">{change.after}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Facets({
  label,
  param,
  current,
  values,
  other,
}: {
  label: string;
  param: string;
  current?: string;
  values: string[];
  other: string;
}) {
  if (values.length === 0) return null;
  const qs = (v?: string) =>
    `/admin/audit?${[other, v ? `${param}=${v}` : ""].filter(Boolean).join("&")}`;

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className="text-xs uppercase tracking-[0.08em] text-ink-muted w-14">
        {label}
      </span>
      <Link
        href={qs()}
        className={`border px-2.5 py-1 text-xs transition-colors ${
          !current ? "border-ink text-ink" : "border-line text-ink-muted hover:border-ink-faint"
        }`}
      >
        All
      </Link>
      {values.map((value) => (
        <Link
          key={value}
          href={qs(value)}
          className={`border px-2.5 py-1 text-xs transition-colors ${
            current === value
              ? "border-ink text-ink"
              : "border-line text-ink-muted hover:border-ink-faint"
          }`}
        >
          {value}
        </Link>
      ))}
    </div>
  );
}

export const instant = false;
