import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { connectDb, Session, User } from "@/lib/db";
import {
  ACCESS_TTL_SECONDS,
  computeSessionPolicy,
} from "./session-policy";

/**
 * Session handling per proposal section 5.3: a short-lived access token plus
 * a rotating refresh token in an httpOnly cookie, with reuse detection.
 *
 * Why both: the access token is a stateless JWT so a page render needs no
 * database round trip, while the refresh token is stored hashed so a session
 * can actually be revoked. A JWT alone cannot be revoked; a database session
 * alone costs a query on every request.
 */

const ACCESS_COOKIE = "nfa_access";
const REFRESH_COOKIE = "nfa_refresh";

export type Role = "CUSTOMER" | "TRANSLATOR" | "EDITOR" | "ADMIN";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 16) {
    throw new Error(
      "AUTH_SECRET is missing or too short. Generate one with: openssl rand -base64 32",
    );
  }
  return new TextEncoder().encode(value);
}

/** Refresh tokens are stored hashed, so a database leak does not hand an
 *  attacker usable sessions. SHA-256 rather than Argon2 is right here: the
 *  token is already 256 bits of entropy, so there is nothing to brute force
 *  and the lookup needs to be fast. */
function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

async function signAccessToken(user: SessionUser): Promise<string> {
  return new SignJWT({ email: user.email, name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifyAccessToken(
  token: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    const p = payload as JWTPayload & {
      email?: string;
      name?: string;
      role?: Role;
    };
    if (!p.sub || !p.email || !p.role) return null;
    return { id: p.sub, email: p.email, name: p.name ?? "", role: p.role };
  } catch {
    return null;
  }
}

async function setCookies(
  user: SessionUser,
  rawRefresh: string,
  policy: ReturnType<typeof computeSessionPolicy>,
) {
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";

  jar.set(ACCESS_COOKIE, await signAccessToken(user), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    ...(policy.accessCookieMaxAge !== undefined
      ? { maxAge: policy.accessCookieMaxAge }
      : {}),
  });

  jar.set(REFRESH_COOKIE, rawRefresh, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    ...(policy.refreshCookieExpires
      ? { expires: policy.refreshCookieExpires }
      : {}),
  });
}

export async function createSession(
  user: SessionUser,
  meta: { userAgent?: string; ipAddress?: string; rememberMe?: boolean } = {},
): Promise<void> {
  await connectDb();

  const rawRefresh = randomBytes(32).toString("base64url");
  const rememberMe = meta.rememberMe !== false;
  const policy = computeSessionPolicy(rememberMe);

  await Session.create({
    user: user.id,
    refreshTokenHash: hashToken(rawRefresh),
    expiresAt: policy.expiresAt,
    persistent: policy.persistent,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  await setCookies(user, rawRefresh, policy);
}

/**
 * Exchanges a refresh token for a new pair, rotating it.
 *
 * Reuse detection: a token already rotated away (`replacedBy` set) or revoked
 * should never be seen again, so seeing one means the chain leaked and the
 * whole family for that user is revoked.
 */
export async function refreshSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(REFRESH_COOKIE)?.value;
  if (!raw) return null;

  await connectDb();

  const session = await Session.findOne({
    refreshTokenHash: hashToken(raw),
  }).populate("user");

  if (!session) return null;

  if (session.revokedAt || session.replacedBy) {
    await Session.updateMany(
      { user: session.user, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    await clearSessionCookies();
    return null;
  }

  if (session.expiresAt < new Date()) {
    await clearSessionCookies();
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const u = session.user as any;
  if (!u || u.deletedAt) {
    await clearSessionCookies();
    return null;
  }

  const user: SessionUser = {
    id: String(u._id),
    email: u.email,
    name: u.name,
    role: u.role,
  };

  const newRaw = randomBytes(32).toString("base64url");
  const rememberMe = session.persistent !== false;
  const policy = computeSessionPolicy(rememberMe);

  const replacement = await Session.create({
    user: user.id,
    refreshTokenHash: hashToken(newRaw),
    expiresAt: policy.expiresAt,
    persistent: policy.persistent,
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
  });

  await Session.updateOne(
    { _id: session._id },
    { $set: { replacedBy: replacement._id, revokedAt: new Date() } },
  );

  await setCookies(user, newRaw, policy);
  return user;
}

export async function clearSessionCookies(): Promise<void> {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const raw = jar.get(REFRESH_COOKIE)?.value;
  if (raw) {
    await connectDb();
    await Session.updateMany(
      { refreshTokenHash: hashToken(raw), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    ).catch(() => {});
  }
  await clearSessionCookies();
}

/** "Log out of all devices" (proposal section 5.3). */
export async function destroyAllSessions(userId: string): Promise<void> {
  await connectDb();
  await Session.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await clearSessionCookies();
}

/** The signed-in user, or null. Falls back to a refresh when the short-lived
 *  access token has expired, so a session lasts its full 30 days without the
 *  visitor noticing the 15-minute rotation. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  if (access) {
    const user = await verifyAccessToken(access);
    if (user) return user;
  }
  return refreshSession();
}

/**
 * The signed-in user, read only — never rotates.
 *
 * `getCurrentUser` falls back to `refreshSession`, which writes cookies, and
 * a cookie write during a Server Component render throws. Anything that only
 * needs to *display* who is signed in (the header, say) must use this
 * instead: it reads the access token and stops there. The cost is that the
 * header shows a signed-out state for the gap between the access token
 * expiring and the next request that can legitimately rotate it.
 */
export async function peekSessionUser(): Promise<SessionUser | null> {
  // Request-bound for the same reason `readSessionUser` is: verifying the
  // access token reads the clock, and the prerender pass flags that even on
  // a route the cookie read has already made dynamic.
  await connection();

  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  if (!access) return null;
  return verifyAccessToken(access);
}

/**
 * The signed-in user, for a render that must be *correct* rather than cheap.
 *
 * `peekSessionUser` returns null the moment the fifteen-minute access token
 * lapses, which is right for a header but catastrophic for a route guard:
 * an administrator reading one page for a quarter of an hour would be shown
 * a 404 on their next click. `getCurrentUser` gets it right but rotates the
 * refresh token, and rotation inside a Server Component throws —
 * "Cookies can only be modified in a Server Action or Route Handler" — and
 * the admin area 500s.
 *
 * Rotating anyway and swallowing the cookie error would be worse than
 * either: the database would record the new token while the browser kept
 * the old one, and the next request would look exactly like a stolen token
 * being replayed. Reuse detection would then revoke every session the user
 * has.
 *
 * So this validates the refresh token WITHOUT rotating it and writes
 * nothing. Rotation stays in `getCurrentUser`, where there is a server
 * action or route handler to do it in.
 */
export async function readSessionUser(): Promise<SessionUser | null> {
  /**
   * Declares this as request-bound before anything else happens.
   *
   * Verifying the access token reads the current time — jose has to, to
   * check `exp` — and with `cacheComponents` enabled Next treats an
   * unstable read during a prerender as an error. Reading cookies already
   * makes the route dynamic, but the prerender pass still runs and still
   * flags it. `connection()` says plainly that there is no answer without
   * a request, which is true: this function is about who is asking.
   */
  await connection();

  const jar = await cookies();

  const access = jar.get(ACCESS_COOKIE)?.value;
  if (access) {
    const user = await verifyAccessToken(access);
    if (user) return user;
  }

  const raw = jar.get(REFRESH_COOKIE)?.value;
  if (!raw) return null;

  await connectDb();

  /**
   * Expiry is compared by the database, not by this process.
   *
   * `new Date()` read during a render is an unstable value, and with
   * `cacheComponents` enabled Next refuses to prerender the route that
   * contains it — which took out the admin area and the sign-in page.
   * `$$NOW` is MongoDB's own clock, evaluated server-side, so the query
   * says the same thing without an unstable read. It is also more correct:
   * the database's clock is the one the token was written against.
   */
  const session = await Session.findOne({
    refreshTokenHash: hashToken(raw),
    revokedAt: null,
    replacedBy: null,
    $expr: { $gt: ["$expiresAt", "$$NOW"] },
  }).populate("user");

  // Revoked, already rotated, or lapsed — all indistinguishable from "no
  // session" here. Notably this is NOT treated as token reuse: this path
  // never rotates, so it cannot have caused a mismatch, and revoking
  // someone's sessions because they read a page for too long would be a
  // bug of its own.
  if (!session) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const u = session.user as any;
  if (!u || u.deletedAt) return null;

  return {
    id: String(u._id),
    email: u.email,
    name: u.name,
    role: u.role,
  };
}

export { ACCESS_COOKIE, REFRESH_COOKIE, User };
