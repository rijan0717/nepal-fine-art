import "server-only";
import { describeTransport } from "@/lib/email/transport";
import { describeStorage } from "@/lib/media/storage";
import { outboxHealth } from "@/lib/email/outbox";

/**
 * Which subsystems are in a state somebody should know about.
 *
 * Shared by the header's dot and the System status page, so the dot cannot
 * disagree with the page it links to — which is the usual way a status
 * indicator loses its meaning.
 *
 * Deliberately short. Every entry here is something that fails SILENTLY:
 * it does not throw, does not appear in a log anybody reads, and looks
 * exactly like working from inside the application. Anything that fails
 * loudly does not need a dot.
 */

export type SystemWarning = {
  key: string;
  label: string;
  severity: "high" | "low";
};

export async function systemWarnings(): Promise<SystemWarning[]> {
  const mail = await describeTransport();
  const storage = describeStorage();
  const outbox = await outboxHealth();

  const warnings: SystemWarning[] = [];

  if (!mail.delivers) {
    warnings.push({
      key: "email",
      label: mail.suppressed
        ? "Email sending is switched off"
        : "No email is being delivered",
      severity: "high",
    });
  }

  if (outbox.abandoned > 0) {
    warnings.push({
      key: "abandoned",
      label: `${outbox.abandoned} message${outbox.abandoned === 1 ? "" : "s"} abandoned`,
      severity: "high",
    });
  }

  if (!storage.durable) {
    warnings.push({
      key: "storage",
      label: "Uploads are on local disk",
      severity: "low",
    });
  }

  return warnings;
}
