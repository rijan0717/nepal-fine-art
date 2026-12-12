import Link from "next/link";
import { requireRole } from "@/lib/auth/guards";
import { describeTransport } from "@/lib/email/transport";
import { describeStorage } from "@/lib/media/storage";
import { machineProvider } from "@/lib/translations/machine";
import { outboxHealth } from "@/lib/email/outbox";
import { contactChannels } from "@/lib/contact/channels";
import { systemWarnings } from "@/lib/admin/system-status";
import { getSiteSettings } from "@/lib/settings/queries";

export const metadata = { title: "System status", robots: { index: false } };

/**
 * What is configured, and what is quietly not.
 *
 * These warnings used to sit at the top of the dashboard, above the
 * numbers. They are important and they are also permanent — nobody is
 * going to configure an email provider this morning because a banner asked
 * — so every day they pushed the actual work further down the page and
 * trained people to scroll past the top of their own dashboard.
 *
 * Here instead, with a dot in the header when something is wrong. The
 * point of a subsystem page is that it is honest about things that fail
 * SILENTLY: an unconfigured mail transport looks identical to a working
 * one from inside the application, and nobody finds out until a buyer asks
 * where their confirmation went.
 */
export default async function SystemStatusPage() {
  await requireRole("ADMIN");

  const mail = await describeTransport();
  const storage = describeStorage();
  const translate = machineProvider();
  const outbox = await outboxHealth();
  const channels = contactChannels(await getSiteSettings());
  const warnings = await systemWarnings();

  const rows = [
    {
      name: "Email delivery",
      ok: mail.delivers,
      value: mail.delivers ? `Sending through ${mail.name}` : "Not delivering",
      detail: mail.delivers
        ? `${outbox.pending} message${outbox.pending === 1 ? "" : "s"} queued for the next worker run.`
        : mail.suppressed
          ? "A key is in place, but EMAIL_TRANSPORT=log is switching sending off. Messages are written to the server log and stay queued."
          : "Messages are written to the server log only. Order confirmations and password resets are queued and will send as soon as a Resend key is entered under Keys and services — nothing is lost meanwhile.",
    },
    {
      name: "Abandoned messages",
      ok: outbox.abandoned === 0,
      value:
        outbox.abandoned === 0 ? "None" : `${outbox.abandoned} abandoned`,
      detail:
        outbox.abandoned === 0
          ? "Nothing has exhausted its retries."
          : "These failed repeatedly over most of a day and will not be retried. They need a person.",
    },
    {
      name: "Scheduler",
      ok: null,
      value: "Cannot be checked from here",
      detail:
        "/api/cron/sweep and /api/cron/email need an external scheduler calling them once a minute. Neither runs on its own. If reservations never expire or queued email never sends, this is why.",
    },
    {
      name: "Image storage",
      ok: storage.durable,
      value: storage.name,
      detail: storage.durable
        ? "Durable storage."
        : "Uploads are written to this server's own disk. Fine on a normal server; on a platform with an ephemeral filesystem they will not survive a deploy.",
    },
    {
      name: "Machine translation",
      ok: null,
      value: translate === "none" ? "Not configured" : translate,
      detail:
        translate === "none"
          ? "Translators write Nepali from scratch. Set TRANSLATE_PROVIDER to offer a draft to correct — NLLB-200 locally needs no key and no network."
          : "Drafts only. Nothing is published without a person reviewing it.",
    },
    {
      name: "Phone and WhatsApp",
      ok: Boolean(channels.phoneDial || channels.whatsapp),
      value:
        channels.phoneDial || channels.whatsapp
          ? [channels.phoneDisplay, channels.whatsapp && "WhatsApp"]
              .filter(Boolean)
              .join(" · ")
          : "Not set",
      detail:
        channels.phoneDial || channels.whatsapp
          ? "Shown on the commissions pages, and as the chat button on every artwork page."
          : "The call and WhatsApp buttons are hidden until a number is entered under Gallery details, or NEXT_PUBLIC_GALLERY_PHONE / NEXT_PUBLIC_WHATSAPP_NUMBER is set.",
    },
  ];

  return (
    <div>
      <h1 className="text-3xl text-ink mb-1">System status</h1>
      <p className="text-sm text-ink-muted mb-8">
        Subsystems that can fail without anybody noticing.{" "}
        {warnings.length === 0
          ? "Everything here is configured."
          : `${warnings.length} need${warnings.length === 1 ? "s" : ""} attention.`}
      </p>

      <ul className="border border-line bg-paper divide-y divide-line">
        {rows.map((row) => (
          <li key={row.name} className="p-4 flex gap-4">
            <span
              aria-hidden="true"
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                row.ok === null
                  ? "bg-line-strong"
                  : row.ok
                    ? "bg-available"
                    : "bg-danger"
              }`}
            />
            <div className="min-w-0">
              <p className="text-ink">
                {row.name}
                <span className="sr-only">
                  {row.ok === null
                    ? " — unknown"
                    : row.ok
                      ? " — ok"
                      : " — needs attention"}
                </span>
                <span className="ml-2 text-sm text-ink-muted">{row.value}</span>
              </p>
              <p className="mt-1 text-sm text-ink-faint">{row.detail}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-8 text-xs text-ink-faint">
        Email and Google sign-in are switched on by entering a key under{" "}
        <Link
          href="/admin/integrations"
          className="underline underline-offset-4 hover:text-ink"
        >
          Keys &amp; services
        </Link>
        ; the telephone and WhatsApp numbers are edited under{" "}
        <Link
          href="/admin/site"
          className="underline underline-offset-4 hover:text-ink"
        >
          Gallery details
        </Link>
        . The rest comes from the environment — see the README.{" "}
        <Link
          href="/admin"
          className="underline underline-offset-4 hover:text-ink"
        >
          Back to the dashboard
        </Link>
      </p>
    </div>
  );
}

export const instant = false;
