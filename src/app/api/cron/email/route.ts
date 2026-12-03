import { connection, NextResponse, type NextRequest } from "next/server";
import { processOutbox } from "@/lib/email/outbox";
import { isCronRequest } from "@/lib/security/cron-auth";

/**
 * The transactional email worker (proposal section 10.5, rule 7).
 *
 * Nothing in the application sends mail; it queues it. This is what drains
 * the queue, and it is the only caller of the transport. Point the same
 * scheduler at it as the reservation sweep, roughly once a minute.
 *
 * The batch size is capped so one invocation cannot run unboundedly long
 * behind a slow provider. Whatever is left stays queued for the next run,
 * which is the whole point of having a queue.
 */
const BATCH = 20;

export async function GET(request: NextRequest) {
  await connection();

  if (!isCronRequest(request)) return new NextResponse(null, { status: 404 });

  try {
    const summary = await processOutbox(BATCH);
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    // A failure here must not lose the queue: every claimed row is either
    // marked SENT, put back as PENDING, or ABANDONED before this can throw,
    // so the worst case is that the rest of the batch waits a minute.
    console.error("[cron/email] failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
