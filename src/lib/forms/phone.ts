/**
 * "Could this be rung?" — the one definition, for both sides.
 *
 * NOT `isValidNepaliPhone`, and the difference is deliberate. That rule
 * belongs where a courier has to ring the number: checkout and the
 * address book, because the gallery delivers inside Nepal and a Paris
 * mobile is not a delivery contact. An ENQUIRY is a different thing —
 * collectors write from abroad, and refusing "+44 20 7946 0958" turns
 * the buyer away rather than correcting them.
 *
 * In its own file, with no "use client" on it, because the browser's
 * rules in `validation.ts` cannot be imported by a server action and a
 * second copy of this expression is a second thing to keep in step.
 *
 * Seven digits is the shortest national subscriber number still in use;
 * fifteen is the most E.164 allows. The punctuation a number is written
 * with — spaces, brackets, dashes, dots, a leading plus — is stripped
 * before counting, so the shape of the writing is never the thing that
 * fails.
 */
export function looksLikePhoneNumber(value: string): boolean {
  const digits = value.replace(/[\s()+\-.]/g, "");
  return /^\d{7,15}$/.test(digits);
}
