import "server-only";
import { notFound } from "next/navigation";
import { readSessionUser, type Role, type SessionUser } from "./session";

/**
 * Role hierarchy (proposal section 5.3).
 *
 * TRANSLATOR is deliberately separate from EDITOR rather than above or below
 * it: a translator may edit Nepali copy but must not publish or touch orders,
 * so cultural review can be delegated to someone trusted with language
 * without also handing them the till.
 */
const RANK: Record<Role, number> = {
  CUSTOMER: 0,
  TRANSLATOR: 1,
  EDITOR: 2,
  ADMIN: 3,
};

export function hasRole(user: SessionUser | null, minimum: Role): boolean {
  if (!user) return false;
  return RANK[user.role] >= RANK[minimum];
}

export function canEditContent(user: SessionUser | null): boolean {
  return hasRole(user, "EDITOR");
}

/** Translators may change Nepali copy but not publish it. */
export function canTranslate(user: SessionUser | null): boolean {
  return hasRole(user, "TRANSLATOR");
}

export function canManageOrders(user: SessionUser | null): boolean {
  return hasRole(user, "ADMIN");
}

/**
 * Requires at least `minimum` to continue.
 *
 * Responds with 404 rather than 403 for anyone lacking the role. A 403 tells
 * an unauthenticated prober that the path exists and is worth attacking; a
 * 404 tells them nothing. Genuine staff always know the admin path already.
 */
export async function requireRole(minimum: Role): Promise<SessionUser> {
  // readSessionUser, not getCurrentUser: guards run inside Server Component
  // renders as well as inside actions, and rotating the refresh token during
  // a render throws. See the comment on readSessionUser.
  const user = await readSessionUser();
  if (!hasRole(user, minimum)) notFound();
  return user!;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await readSessionUser();
  if (!user) notFound();
  return user;
}
