import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * The two message catalogues, checked against each other.
 *
 * This is the half of the localisation QA a machine can do (proposal
 * section 16). It cannot read Nepali, and nothing here substitutes for the
 * §6.4 review by a Nepali speaker — what it catches is the class of fault
 * that review would never see, because the English side looks right:
 *
 *   1. a key in one catalogue and not the other. next-intl falls back to
 *      the key itself, so a Nepali reader is shown `account.addresses.title`
 *      where a heading should be, and nothing in the build complains;
 *   2. an ICU placeholder or rich-text tag that does not match. `{count}`
 *      renamed on one side throws at render time, in that language only,
 *      on the page nobody tested in it;
 *   3. an empty string, which renders as nothing at all.
 *
 * It also REPORTS, without failing, every string that is identical in both
 * files. Some are correct — an email address, a brand name — and the rest
 * are English still waiting for a translator. The allowlist below is the
 * line between the two, and it is short on purpose: a long one is a way of
 * not noticing.
 */

const DIR = fileURLToPath(new URL("../messages/", import.meta.url));

const read = (locale) =>
  JSON.parse(readFileSync(`${DIR}${locale}.json`, "utf8"));

/** Annotations for translators, not strings anything renders. */
const isNote = (key) => key.split(".").some((part) => part.startsWith("_"));

/**
 * A string is the same in both languages ON PURPOSE when ne.json carries a
 * `_<key>_note` beside it saying why.
 *
 * That convention was already in the catalogue — `site._tagline_note`
 * explains that the brand name stays in Latin script in every locale — so
 * this reads it rather than keeping a second list in a file no translator
 * opens. The reason then sits next to the string it is about, in the file
 * the person who needs it is already editing.
 */
const hasNote = (catalogue, key) => {
  const parts = key.split(".");
  const name = parts.pop();
  return [...parts, `_${name}_note`].join(".") in catalogue;
};

function flatten(value, prefix = "", out = {}) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      flatten(child, path, out);
    } else {
      out[path] = child;
    }
  }
  return out;
}

const placeholders = (value) =>
  new Set(
    [...String(value).matchAll(/\{\s*([a-zA-Z0-9_]+)/g)].map((m) => m[1]),
  );

const tags = (value) =>
  new Set([...String(value).matchAll(/<([a-zA-Z0-9_]+)>/g)].map((m) => m[1]));

const difference = (a, b) => [
  ...[...a].filter((x) => !b.has(x)),
  ...[...b].filter((x) => !a.has(x)),
];

const en = flatten(read("en"));
const ne = flatten(read("ne"));

let failures = 0;
const untranslated = [];

const report = (message) => {
  console.log(`  FAIL  ${message}`);
  failures += 1;
};

for (const key of Object.keys(en)) {
  if (isNote(key)) continue;
  if (!(key in ne)) report(`${key} — missing from ne.json`);
}

for (const key of Object.keys(ne)) {
  if (isNote(key)) continue;
  if (!(key in en)) report(`${key} — in ne.json, not in en.json`);
}

for (const key of Object.keys(en)) {
  if (isNote(key) || !(key in ne)) continue;

  if (String(ne[key]).trim() === "") {
    report(`${key} — empty in ne.json`);
    continue;
  }

  const missedPlaceholders = difference(
    placeholders(en[key]),
    placeholders(ne[key]),
  );
  if (missedPlaceholders.length > 0) {
    report(`${key} — placeholders differ: ${missedPlaceholders.join(", ")}`);
  }

  const missedTags = difference(tags(en[key]), tags(ne[key]));
  if (missedTags.length > 0) {
    report(`${key} — rich-text tags differ: ${missedTags.join(", ")}`);
  }

  if (en[key] === ne[key] && !hasNote(ne, key)) {
    untranslated.push(key);
  }
}

if (untranslated.length > 0) {
  console.log(
    `\n  ${untranslated.length} string${untranslated.length === 1 ? "" : "s"} identical in both languages — English still, or deliberate:`,
  );
  for (const key of untranslated) console.log(`          ${key}`);
}

const checked = Object.keys(en).filter((key) => !isNote(key)).length;

console.log(
  `\n${checked} keys checked, ${failures} problem${failures === 1 ? "" : "s"}\n`,
);

process.exit(failures > 0 ? 1 : 0);
