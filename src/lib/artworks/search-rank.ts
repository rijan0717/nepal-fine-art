/**
 * Pure search-ranking and escaping helpers.
 *
 * Kept database-free so ranking behaviour (prefix priority, word-boundary
 * matching, single-letter queries, and regex escaping) can be unit tested.
 */

export function escapeSearchRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Scores how closely a candidate record matches `term`.
 * Higher-priority fields earlier in `fields` receive extra weight, and
 * prefix / word-start matches outrank mid-word substrings — crucial when a
 * visitor types just 1 or 2 letters.
 */
export function scoreSearchMatch(
  term: string,
  fields: readonly (string | null | undefined)[],
): number {
  const needle = term.trim().toLowerCase();
  if (!needle) return 0;

  let best = 0;
  for (let i = 0; i < fields.length; i += 1) {
    const raw = fields[i]?.trim().toLowerCase();
    if (!raw) continue;

    const fieldWeight = Math.max(1, fields.length - i) * 10;

    if (raw === needle) {
      best = Math.max(best, 100 + fieldWeight);
    } else if (raw.startsWith(needle)) {
      best = Math.max(best, 80 + fieldWeight);
    } else {
      const words = raw.split(/[\s\-_,./()&]+/);
      if (words.some((w) => w.startsWith(needle))) {
        best = Math.max(best, 60 + fieldWeight);
      } else if (raw.includes(needle)) {
        best = Math.max(best, 35 + fieldWeight);
      }
    }
  }

  return best;
}
