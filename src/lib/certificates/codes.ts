import { randomInt } from "node:crypto";

/**
 * Verification code shape, kept pure.
 *
 * Separate from `service.ts` because that file is `server-only`, and the
 * verify form needs to normalise a code in the browser before it builds
 * the URL. Same split as the media and email constants.
 *
 * The alphabet excludes every lookalike — I/1, O/0, S/5, Z/2, U/V —
 * because this is read off a printed card and typed in by hand, often by
 * someone who is not the buyer. Deliberately the same alphabet as order
 * numbers, so the gallery only has one rule to explain.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRTWXY3456789";

export const CERTIFICATE_PATTERN = /^NFA-C-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function generateVerificationCode(): string {
  const block = () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `NFA-C-${block()}-${block()}`;
}

/** Accepts what someone types off a card: lower case, spaces, missing or
 *  doubled hyphens, with or without the prefix. */
export function normaliseVerificationCode(raw: string): string {
  const chars = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = chars.startsWith("NFAC") ? chars.slice(4) : chars;
  if (body.length !== 8) return `NFA-C-${body}`;
  return `NFA-C-${body.slice(0, 4)}-${body.slice(4)}`;
}

export function isValidVerificationCode(code: string): boolean {
  return CERTIFICATE_PATTERN.test(code);
}
