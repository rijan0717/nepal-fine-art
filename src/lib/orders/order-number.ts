import { randomInt } from "node:crypto";

/**
 * Order numbers.
 *
 * Read aloud down a phone line, written on a courier slip and typed into the
 * tracking form, so the alphabet excludes everything that gets misread:
 * I/1, O/0, S/5, Z/2, U/V. What is left is unambiguous in both Latin
 * handwriting and over a bad connection.
 *
 * Random rather than sequential. A sequential number tells a competitor how
 * many pieces sold this month, and lets anyone with one order number guess
 * their neighbours'. Thirty-two bits of entropy over a month's worth of
 * orders makes a collision vanishingly unlikely, and the unique index on
 * `orderNo` catches the case where it happens anyway.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRTWXY3456789";

export function generateOrderNo(now: Date = new Date()): string {
  const yy = String(now.getUTCFullYear() % 100).padStart(2, "0");
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");

  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += ALPHABET[randomInt(ALPHABET.length)];
  }

  return `NFA-${yy}${mm}-${suffix}`;
}

/**
 * Accepts what a customer actually types into the tracking form: lower case,
 * stray spaces, missing or doubled hyphens, with or without the prefix.
 * Everything that is not a letter or digit is discarded and the canonical
 * shape is rebuilt from what remains.
 */
export function normaliseOrderNo(raw: string): string {
  const chars = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = chars.startsWith("NFA") ? chars.slice(3) : chars;
  if (body.length !== 10) return `NFA-${body}`;
  return `NFA-${body.slice(0, 4)}-${body.slice(4)}`;
}

export const ORDER_NO_PATTERN = /^NFA-\d{4}-[A-Z0-9]{6}$/;

export function isValidOrderNo(value: string): boolean {
  return ORDER_NO_PATTERN.test(value);
}
