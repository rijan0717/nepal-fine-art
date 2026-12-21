import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { auditFacets, listAudit, type AuditEntry } from "@/lib/admin/audit";
import {
  ACTIVITY_KINDS,
  ACTIVITY_KIND_LABEL,
  type Tone,
} from "@/lib/admin/audit-describe";
import { listHref, PAGE_SIZE } from "@/lib/admin/list-params";

export const metadata = { title: "Activity log", robots: { index: false } };

const BASE = "/admin/audit";

/**
 * Who changed what, and when — in sentences.
 *
 * The rows are written for the machine (`order.processing`,
 * `compareAtNpr`, a hex id). This screen reads them back for a person:
 * "Gallery Admin moved order NFA-1042 to Processing", with the fields
 * that changed under it in plain labels, and the raw record a click
 * away for anyone who needs it.
 *
 * ADMIN ONLY, not EDITOR. The other admin screens show the gallery's
 * own content; this one shows what every colleague has done, including
 * IP addresses. That is a different kind of access and belongs with
 * whoever is accountable for the shop, not with everyone who can edit
 * a caption.
 *
 * READ ONLY. There is deliberately no button here that writes: a log
 * an administrator can edit answers no question worth asking.
 *
 * No JavaScript. Filters are a GET form, paging is links, the technical
 * details are a native <details>. State lives in the URL, so a filtered
 * page can be bookmarked or sent to a colleague.
 */
export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireRole("ADMIN");

  const search = await searchParams;
  const page = Math.max(1, Math.trunc(Number(search.page)) || 1);
  const filters = {
    entityType: search.type,
    kind: search.kind,
    actorId: search.who,
  };

  const [{ entries, total }, facets] = await Promise.all([
    listAudit(filters, page),
    auditFacets(),
  ]);

  const filtered = Boolean(search.type || search.kind || search.who);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = { type: search.type, kind: search.kind, who: search.who };

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl text-ink mb-1">Activity log</h1>
        <p className="text-sm text-ink-muted max-w-2xl">
          Everything the team has changed in the admin, newest first. This
          page only reads: nothing here can be edited or removed, so what it
          says happened is what happened.
        </p>
      </header>

      <form
        method="get"
        action={BASE}
        className="mb-6 flex flex-wrap items-end gap-3 border border-line bg-paper p-4"
      >
        <Select
          name="kind"
          label="What happened"
          value={search.kind}
          options={ACTIVITY_KINDS.map((k) => ({ value: k, label: ACTIVITY_KIND_LABEL[k] }))}
          all="Anything"
        />
        <Select
          name="type"
          label="To what"
          value={search.type}
          options={facets.entityTypes}
          all="Everything"
        />
        <Select
          name="who"
          label="By whom"
          value={search.who}
          options={facets.actors.map((a) => ({ value: a.id, label: a.name }))}
          all="Anyone"
        />
        <button
          type="submit"
          className="border border-line-strong px-4 py-2 text-sm hover:border-ink transition-colors"
        >
          Show
        </button>
        {filtered && (
          <Link
            href={BASE}
            className="px-2 py-2 text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Clear
          </Link>
        )}
        <p className="ml-auto text-sm text-ink-muted tabular-nums" aria-live="polite">
          {total === 0
            ? "No entries"
            : total === 1
              ? "1 entry"
              : `${total.toLocaleString("en-GB")} entries`}
        </p>
      </form>

      {entries.length === 0 ? (
        <div className="border border-line bg-paper px-6 py-16 text-center">
          <p className="text-ink-muted">
            {filtered
              ? "Nothing matches these filters."
              : "Nothing has been recorded yet. Changes made in the admin will appear here."}
          </p>
          {filtered && (
            <Link
              href={BASE}
              className="mt-4 inline-block text-sm text-ink underline underline-offset-4"
            >
              Show everything
            </Link>
          )}
        </div>
      ) : (
        <ol className="space-y-8">
          {groupByDay(entries).map((group) => (
            <li key={group.day}>
              <h2 className="mb-3 text-xs uppercase tracking-[0.08em] text-ink-muted">
                {group.label}
              </h2>
              <ol className="space-y-3">
                {group.entries.map((entry) => (
                  <Entry key={entry.id} entry={entry} />
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}

      {pages > 1 && (
        <nav
          aria-label="Pagination"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <p className="text-ink-muted tabular-nums">
            Page {page} of {pages}
          </p>
          <div className="flex items-center gap-3">
            {page > 1 ? (
              <Link
                href={listHref(BASE, current, { page: page - 1 })}
                className="border border-line px-3 py-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors"
              >
                Newer
              </Link>
            ) : (
              <span className="px-3 py-1.5 text-ink-faint">Newer</span>
            )}
            {page < pages ? (
              <Link
                href={listHref(BASE, current, { page: page + 1 })}
                className="border border-line px-3 py-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors"
              >
                Older
              </Link>
            ) : (
              <span className="px-3 py-1.5 text-ink-faint">Older</span>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

const TONE_MARK: Record<Tone, string> = {
  neutral: "bg-line-strong",
  good: "bg-available",
  warn: "bg-accent",
  bad: "bg-danger",
};

function Entry({ entry }: { entry: AuditEntry }) {
  const who = entry.actor ? entry.actor.name : "The system";
  const when = new Date(entry.createdAt);

  return (
    <li className="border border-line bg-paper p-4 sm:p-5">
      <div className="flex gap-3">
        <span
          aria-hidden="true"
          className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${TONE_MARK[entry.tone]}`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-base text-ink leading-snug">
            <span className="font-medium">{who}</span> {entry.sentence}.
          </p>

          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs text-ink-muted">
            <time dateTime={entry.createdAt} className="tabular-nums">
              {when.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
            </time>
            <span>{entry.entity.type}</span>
            {entry.entity.href && (
              <Link
                href={entry.entity.href}
                className="underline underline-offset-4 hover:text-ink"
              >
                Open
              </Link>
            )}
          </p>

          {entry.changes.length > 0 && (
            <dl className="mt-3 grid gap-x-6 gap-y-1.5 border-t border-line pt-3 text-sm sm:grid-cols-[minmax(0,14rem)_1fr]">
              {entry.changes.map((change) => (
                <div key={change.field} className="contents">
                  <dt className="text-ink-muted">{change.label}</dt>
                  <dd className="text-ink min-w-0 break-words">
                    {change.before === "empty" || change.before === "No" || change.before === "none" ? (
                      <>
                        <span className="text-ink-muted">set to </span>
                        {change.after}
                      </>
                    ) : change.after === "empty" || change.after === "none" ? (
                      <>
                        <span className="text-ink-muted">cleared, was </span>
                        <span className="line-through decoration-ink-faint">{change.before}</span>
                      </>
                    ) : (
                      <>
                        <span className="line-through decoration-ink-faint text-ink-muted">
                          {change.before}
                        </span>
                        <span className="text-ink-muted"> → </span>
                        {change.after}
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <details className="group mt-3 text-xs text-ink-muted">
            <summary className="cursor-pointer list-none select-none underline-offset-4 hover:text-ink hover:underline [&::-webkit-details-marker]:hidden">
              Technical details
            </summary>
            <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
              <dt>Action code</dt>
              <dd><code>{entry.raw.action}</code></dd>
              <dt>Record</dt>
              <dd>
                <code>{entry.raw.entityType}</code>
                {entry.raw.entityId && (
                  <>
                    {" · "}
                    <code>{entry.raw.entityId}</code>
                  </>
                )}
              </dd>
              {entry.actor && (
                <>
                  <dt>By</dt>
                  <dd>
                    {entry.actor.name}
                    {entry.actor.email && ` (${entry.actor.email})`}
                  </dd>
                </>
              )}
              <dt>Exact time</dt>
              <dd className="tabular-nums">{when.toLocaleString("en-GB")}</dd>
              {entry.raw.ipAddress && (
                <>
                  <dt>From IP</dt>
                  <dd className="tabular-nums">{entry.raw.ipAddress}</dd>
                </>
              )}
            </dl>
          </details>
        </div>
      </div>
    </li>
  );
}

function Select({
  name,
  label,
  value,
  options,
  all,
}: {
  name: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
  all: string;
}) {
  const id = `audit-${name}`;
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-xs text-ink-muted">
      {label}
      <select
        id={id}
        name={name}
        defaultValue={value ?? ""}
        className="min-w-[11rem] border border-line bg-paper px-3 py-2 text-sm text-ink"
      >
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ------------------------------------------------------------------ */

/**
 * Rows under the day they happened: "Today", "Yesterday", then the
 * date. A list of timestamps is hard to scan; a list of days is not.
 */
function groupByDay(entries: AuditEntry[]) {
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));

  const groups: { day: string; label: string; entries: AuditEntry[] }[] = [];
  for (const entry of entries) {
    const d = new Date(entry.createdAt);
    const day = dayKey(d);
    let group = groups[groups.length - 1];
    if (!group || group.day !== day) {
      const label =
        day === today
          ? "Today"
          : day === yesterday
            ? "Yesterday"
            : d.toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              });
      group = { day, label, entries: [] };
      groups.push(group);
    }
    group.entries.push(entry);
  }
  return groups;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export const instant = false;
