import type { TargetLanguage } from "./machine";

/**
 * Languages this site can draft into.
 *
 * NOT the same thing as the locales the site is BUILT in. English and
 * Nepali are authored, reviewed and routed — they have their own URLs,
 * their own message catalogues and their own romanised slugs. Everything
 * else in this table is a language the translation tools can produce a
 * draft in, which is a much weaker claim and deliberately so.
 *
 * Adding a row here does not put a language on the site. It lets a
 * translator ask for a draft in it, and gives whatever renders that draft
 * the right `lang`, `dir` and NLLB code. Publishing a third locale means
 * `src/i18n/routing.ts`, a message catalogue and a person who reads the
 * language — see the note in PROGRESS.md.
 *
 * The NLLB codes carry the script as well as the language, which is not
 * decoration: Chinese, Serbian and Punjabi are each written in more than
 * one, and asking for the wrong one returns confident nonsense rather than
 * an error.
 */
export const TARGET_LANGUAGES: Record<string, TargetLanguage> = {
  ne: { bcp47: "ne", nllb: "npi_Deva", englishName: "Nepali" },
  hi: { bcp47: "hi", nllb: "hin_Deva", englishName: "Hindi" },
  bn: { bcp47: "bn", nllb: "ben_Beng", englishName: "Bengali" },
  ja: { bcp47: "ja", nllb: "jpn_Jpan", englishName: "Japanese" },
  ko: { bcp47: "ko", nllb: "kor_Hang", englishName: "Korean" },
  "zh-Hans": {
    bcp47: "zh-Hans",
    nllb: "zho_Hans",
    englishName: "Simplified Chinese",
  },
  fr: { bcp47: "fr", nllb: "fra_Latn", englishName: "French" },
  de: { bcp47: "de", nllb: "deu_Latn", englishName: "German" },
  es: { bcp47: "es", nllb: "spa_Latn", englishName: "Spanish" },
  it: { bcp47: "it", nllb: "ita_Latn", englishName: "Italian" },
  ru: { bcp47: "ru", nllb: "rus_Cyrl", englishName: "Russian" },
  ar: { bcp47: "ar", nllb: "arb_Arab", englishName: "Arabic", rtl: true },
  he: { bcp47: "he", nllb: "heb_Hebr", englishName: "Hebrew", rtl: true },
};

export function targetLanguage(code: string): TargetLanguage | null {
  return TARGET_LANGUAGES[code] ?? null;
}

export function targetLanguageCodes(): string[] {
  return Object.keys(TARGET_LANGUAGES);
}
