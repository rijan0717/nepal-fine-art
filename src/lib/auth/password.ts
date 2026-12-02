import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id parameters (proposal section 13).
 *
 * These follow the OWASP Password Storage Cheat Sheet's recommended minimum
 * for Argon2id: 19 MiB of memory, two iterations, one degree of parallelism.
 * Raising memoryCost is the most effective lever if hardware allows; changing
 * these values does not invalidate existing hashes, because the parameters
 * are encoded in the hash string itself.
 */
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(
  storedHash: string,
  plain: string,
): Promise<boolean> {
  try {
    return await verify(storedHash, plain);
  } catch {
    // A malformed hash must read as "wrong password", never as an error that
    // a caller might mistake for success.
    return false;
  }
}

/**
 * Constant-ish work for accounts that do not exist.
 *
 * Without this, a login attempt for an unknown email returns noticeably
 * faster than one for a known email, which lets an attacker enumerate which
 * addresses are registered. Hashing a throwaway value keeps the timing of
 * both paths comparable.
 */
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHR2YWx1ZQ$8Z4Hs0xT9yKqA3mJvQnWcLd2RfPbXeYgNhUiOkTlMnA";

export async function wasteTimeLikeAVerify(): Promise<void> {
  await verifyPassword(DUMMY_HASH, "not-a-real-password");
}
