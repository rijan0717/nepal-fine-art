import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { prisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/client";

/**
 * Session handling per proposal section 5.3: a short-lived access token,
 * plus a rotating refresh token held in an httpOnly cookie with reuse
 * detection.
 *
 * Why both: the access token is a stateless JWT so that a page render does
 * not need a database round trip, while the refresh token is stored (hashed)
 * in the database so that a session can actually be revoked. A JWT alone
 * cannot be revoked; a database session alone costs a query on every
 * request.
 */

const ACCESS_COOKIE = "nfa_access";
const REFRESH_COOKIE = "nfa_refresh";

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_DAYS = 30;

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
 *  attacker usable sessions. SHA-256 is right here rather than Argon2: the
 *  token is already 256 bits of entropy, so there is nothing to brute force
 *  and the lookup needs to be fast. */
function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

// ---------------------------------------------------------------------------
// Access token
// ---------------------------------------------------------------------------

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
    return {
      id: p.sub,
      email: p.email,
      name: p.name ?? "",
      role: p.role,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Creating and ending sessions
// ---------------------------------------------------------------------------

export async function createSession(
  user: SessionUser,
  meta: { userAgent?: string; ipAddress?: string } = {},
): Promise<void> {
  const rawRefresh = randomBytes(32).toString("base64url");
  const expiresAt = new Date(
    Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await prisma.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashToken(rawRefresh),
      expiresAt,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    },
  });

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

/**
 * Exchanges a refresh token for a new pair, rotating it.
 *
 * Reuse detection: if a token is presented that has already been rotated
 * away (`replacedById` set) or revoked, the whole session family for that
 * user is revoked. A rotated refresh token should never be seen twice, so
 * seeing one means it leaked.
 */
export async function refreshSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(REFRESH_COOKIE)?.value;
  if (!raw) return null;

  const session = await prisma.session.findUnique({
    where: { refreshTokenHash: hashToken(raw) },
    include: { user: true },
  });

  if (!session) return null;

  if (session.revokedAt || session.replacedById) {
    await prisma.session.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await clearSessionCookies();
    return null;
  }

  if (session.expiresAt < new Date()) {
    await clearSessionCookies();
    return null;
  }

  const user: SessionUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
  };

  const newRaw = randomBytes(32).toString("base64url");
  const expiresAt = new Date(
    Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  const replacement = await prisma.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashToken(newRaw),
      expiresAt,
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
    },
  });

  await prisma.session.update({
    where: { id: session.id },
    data: { replacedById: replacement.id, revokedAt: new Date() },
  });

  const secure = process.env.NODE_ENV === "production";
  jar.set(ACCESS_COOKIE, await signAccessToken(user), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });
  jar.set(REFRESH_COOKIE, newRaw, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return user;
}

export async function clearSessionCookies(): Promise<void> {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

/** Ends the current session. */
export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const raw = jar.get(REFRESH_COOKIE)?.value;
  if (raw) {
    await prisma.session
      .updateMany({
        where: { refreshTokenHash: hashToken(raw), revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }
  await clearSessionCookies();
}

/** "Log out of all devices" (proposal section 5.3). */
export async function destroyAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await clearSessionCookies();
}

// ---------------------------------------------------------------------------
// Reading the current user
// ---------------------------------------------------------------------------

/** The signed-in user, or null. Falls back to a refresh when the short-lived
 *  access token has expired, so a session lasts the full 30 days without the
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

export { ACCESS_COOKIE, REFRESH_COOKIE };
