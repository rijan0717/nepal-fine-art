import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { connectDb, Session, User } from "@/lib/db";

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

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 30;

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

async function setCookies(user: SessionUser, rawRefresh: string, expiresAt: Date) {
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";

  jar.set(ACCESS_COOKIE, await signAccessToken(user), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });

  jar.set(REFRESH_COOKIE, rawRefresh, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function createSession(
  user: SessionUser,
  meta: { userAgent?: string; ipAddress?: string } = {},
): Promise<void> {
  await connectDb();

  const rawRefresh = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 86_400_000);

  await Session.create({
    user: user.id,
    refreshTokenHash: hashToken(rawRefresh),
    expiresAt,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  await setCookies(user, rawRefresh, expiresAt);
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
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 86_400_000);

  const replacement = await Session.create({
    user: user.id,
    refreshTokenHash: hashToken(newRaw),
    expiresAt,
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
  });

  await Session.updateOne(
    { _id: session._id },
    { $set: { replacedBy: replacement._id, revokedAt: new Date() } },
  );

  await setCookies(user, newRaw, expiresAt);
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
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  if (!access) return null;
  return verifyAccessToken(access);
}

export { ACCESS_COOKIE, REFRESH_COOKIE, User };
