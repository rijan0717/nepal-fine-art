import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { sweepExpiredReservations } from "@/lib/orders/reservations";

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
 * Authenticated with a shared secret rather than a session, because the
 * caller is a machine. Without `CRON_SECRET` set the route refuses every
 * request: an endpoint that mutates stock must never be open by default
 * because a variable was forgotten.
 *
 * `connection()` rather than `dynamic = "force-dynamic"`: the latter is
 * rejected outright when `cacheComponents` is enabled, and without either
 * one the build treats this handler as static and every scheduled call gets
 * the same cached response — a sweep that silently never runs.
 */

function authorised(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;

  const header = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;

  const offered = Buffer.from(header.slice(prefix.length));
  const expected = Buffer.from(secret);

  // Equal length first: timingSafeEqual throws on a mismatch, and the length
  // itself is not the secret.
  if (offered.length !== expected.length) return false;
  return timingSafeEqual(offered, expected);
}

export async function GET(request: NextRequest) {
  // Opts out of prerendering: this must execute per request.
  await connection();

  if (!authorised(request)) {
    // 404 rather than 401, for the same reason the admin guards use it: a
    // prober learns nothing about what lives here.
    return new NextResponse(null, { status: 404 });
  }

  try {
    const released = await sweepExpiredReservations();
    return NextResponse.json({ ok: true, released });
  } catch (error) {
    console.error("[cron/sweep] failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
