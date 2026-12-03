import { connection, NextResponse, type NextRequest } from "next/server";
import { sweepExpiredReservations } from "@/lib/orders/reservations";
import { isCronRequest } from "@/lib/security/cron-auth";

/**
 * Reservation expiry sweep (proposal section 10.5, rule 3).
 *
 * The sweep function has existed since the reservation work landed, but
 * nothing called it — which meant a lapsed hold was only cleared when the
 * next buyer happened to try the same painting. On a quiet week an abandoned
 * cart could sit on a piece indefinitely. This is the scheduler's entry
 * point: point Vercel Cron, a systemd timer or any external scheduler at it,
 * once a minute.
 *
 * `connection()` rather than `dynamic = "force-dynamic"`: the latter is
 * rejected outright when `cacheComponents` is enabled, and without either
 * one the build treats this handler as static and every scheduled call gets
 * the same cached response — a sweep that silently never runs.
 */
export async function GET(request: NextRequest) {
  // Opts out of prerendering: this must execute per request.
  await connection();

  // 404 rather than 401, for the same reason the admin guards use it: a
  // prober learns nothing about what lives here.
  if (!isCronRequest(request)) return new NextResponse(null, { status: 404 });

  try {
    const released = await sweepExpiredReservations();
    return NextResponse.json({ ok: true, released });
  } catch (error) {
    console.error("[cron/sweep] failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
