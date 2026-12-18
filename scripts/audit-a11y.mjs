import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

/**
 * axe over the pages a visitor actually meets.
 *
 * Proposal section 16 asks for an accessibility audit in CI. This is it:
 * every page below is loaded in a real browser and scanned against the
 * WCAG 2.1 A and AA rules, in both languages, and any violation fails the
 * run with the rule, the impact and the element that broke it.
 *
 * WHAT IT CANNOT DO. axe finds perhaps a third of what a human would. It
 * cannot tell whether an alt text is *true*, whether a focus order makes
 * sense, or whether the Nepali reading of a label matches the English one.
 * A clean run here is a floor, not a pass.
 *
 * WHY BOTH LOCALES. Nepali sets longer words in a script with taller
 * ascenders, which is where contrast and truncation break first. Running
 * English alone would check half the site.
 *
 * It needs the app running:
 *
 *     npm run build && npm start
 *     npm run audit:a11y
 */

const BASE = process.env.AUDIT_BASE_URL ?? "http://127.0.0.1:3000";

/**
 * One per *kind* of page, not one per URL.
 *
 * The gallery has hundreds of artwork pages built from one template; the
 * second one tests the template again and costs another browser load. What
 * earns a place here is a layout nothing else covers. The templates that
 * need a record behind them are not listed — they are discovered below,
 * because a slug written here goes stale the first time one is renamed.
 */
const PATHS = [
  "/",
  "/artworks",
  "/artworks?view=list",
  "/about",
  "/contact",
  "/faq",
  "/commissions",
  "/glossary",
  "/places",
  "/map",
  "/policies",
  "/cart",
  "/checkout",
  "/login",
  "/register",
  "/verify",
  "/blog",
];

/** The Nepali side of the same pages. `localePrefix` is `as-needed`, so
 *  English is unprefixed and Nepali lives under /ne with its own slugs —
 *  hence the handful rather than a mechanical /ne + path. */
const NE_PATHS = [
  "/ne",
  "/ne/kalakriti",
  "/ne/hamro-barema",
  "/ne/sampark",
  "/ne/prashnottar",
  "/ne/nitiharu",
];

/**
 * WCAG 2.1 A and AA. `best-practice` is deliberately left out: it carries
 * rules that are reasonable advice and not a standard, and a CI gate should
 * fail on the thing we committed to.
 */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const browser = await chromium.launch();
// An explicit context, not `browser.newPage()`: axe opens a page of its own
// to finish the run and refuses to work against a browser-owned default.
const context = await browser.newContext({
  // A phone viewport on purpose: it is where most of this audience is, and
  // where reflow, target size and truncation fail first.
  viewport: { width: 390, height: 844 },
  /**
   * `prefers-reduced-motion: reduce`, for correctness rather than courtesy.
   *
   * The storefront reveals most of its text by animating opacity on scroll
   * and on load. axe measures the pixels in front of it, so a run without
   * this reports a contrast failure for whatever happened to be mid-fade —
   * different elements on every run, none of them real. Under reduced
   * motion the reveal is skipped and every element is scanned at its
   * settled opacity, which is also exactly what a motion-sensitive visitor
   * is served.
   */
  reducedMotion: "reduce",
});
const page = await context.newPage();

/**
 * The templates that only exist once there is a record behind them.
 *
 * An artwork page, a place page and a post are three of the most
 * elaborate layouts on the site — gallery, structured data, related
 * works, a narration player — and none of them has a fixed URL, so a
 * hand-written list would either miss them or go stale the first time a
 * slug changed. The first link of each index is as good a specimen as any
 * and is always current.
 *
 * A missing one is not a failure: a catalogue with no places yet, or a
 * journal with nothing published, is a state this site is allowed to be
 * in. It says so and carries on.
 */
async function firstLinkOn(indexPath, pattern) {
  try {
    const response = await page.goto(`${BASE}${indexPath}`, {
      waitUntil: "load",
      timeout: 30_000,
    });
    if (!response || response.status() >= 400) return null;
    const href = await page
      .locator(`a[href*="${pattern}"]`)
      .first()
      .getAttribute("href", { timeout: 5_000 });
    return href && href !== indexPath ? href : null;
  } catch {
    return null;
  }
}

const discovered = [];
for (const [index, pattern] of [
  ["/artworks", "/artworks/"],
  ["/places", "/places/"],
  ["/blog", "/blog/"],
  ["/policies", "/policies/"],
  ["/ne/kalakriti", "/ne/kalakriti/"],
]) {
  const found = await firstLinkOn(index, pattern);
  if (found) discovered.push(found);
  else console.log(`  skip  ${index} — nothing to follow into`);
}

let violations = 0;
let scanned = 0;

for (const path of [...PATHS, ...NE_PATHS, ...discovered]) {
  const url = `${BASE}${path}`;
  try {
    const response = await page.goto(url, { waitUntil: "load", timeout: 30_000 });
    if (!response || response.status() >= 400) {
      console.log(`  FAIL  ${path} — HTTP ${response?.status() ?? "no response"}`);
      violations += 1;
      continue;
    }
  } catch (error) {
    console.log(`  FAIL  ${path} — ${(error instanceof Error ? error.message : String(error)).split("\n")[0]}`);
    violations += 1;
    continue;
  }

  // Webfonts change both metrics and antialiasing, and a page scanned
  // against the fallback face is not the page anyone sees.
  await page.evaluate(() => document.fonts.ready);

  /**
   * Walk the page to the bottom before scanning.
   *
   * Most of the storefront's text arrives through a scroll reveal, which
   * holds an element at opacity 0 until its observer fires. axe scans what
   * is in the DOM, not what is in the viewport, so anything below the fold
   * would be measured at zero opacity — reported as a contrast failure
   * that no reader could ever meet, and a different set of them on every
   * run depending on timing. Scrolling fires every observer, and the walk
   * also loads the lazy images whose alt text is part of what we audit.
   */
  await page.evaluate(async () => {
    const step = window.innerHeight;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 250));
  });

  /**
   * Then wait for the reveals to land.
   *
   * The stagger gives each item its own delay, so on a long page — the
   * checkout form, say — the last of them is still mid-fade when the
   * scroll pass ends. Measuring there reports the footer's build credit as
   * failing contrast, which it does, at an opacity no reader ever sees.
   * The motion library drives these through the Web Animations API, so
   * asking the document directly is exact where another sleep is a guess.
   */
  await page
    .waitForFunction(
      () =>
        document
          .getAnimations()
          .every((animation) => animation.playState !== "running"),
      null,
      { timeout: 8000 },
    )
    .catch(() => {});

  /**
   * Refuse to scan the not-found page.
   *
   * An unknown path answers 200 with the 404 page — streaming commits the
   * status before notFound() runs, see PROGRESS.md — so the status alone
   * cannot tell a mistyped entry in the list above from a real page. A
   * renamed route would otherwise turn into "one more clean page" and the
   * audit would report a pass for something nobody can reach. The marker
   * is set on the not-found page itself for exactly this.
   *
   * Checked here rather than straight after the navigation: on the first
   * cold load of the session the attribute is not reliably in the DOM yet,
   * and a guard that is right four times out of five is not a guard.
   */
  if ((await page.locator("[data-not-found]").count()) > 0) {
    console.log(`  FAIL  ${path} — the not-found page; fix the path list`);
    violations += 1;
    continue;
  }

  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  scanned += 1;

  if (result.violations.length === 0) {
    console.log(`  ok    ${path}`);
    continue;
  }

  console.log(`  FAIL  ${path}`);
  for (const v of result.violations) {
    violations += 1;
    console.log(`          ${v.impact ?? "unknown"}  ${v.id}: ${v.help}`);
    for (const node of v.nodes.slice(0, 3)) {
      console.log(`            ${node.target.join(" ")}`);
    }
    if (v.nodes.length > 3) {
      console.log(`            …and ${v.nodes.length - 3} more`);
    }
    console.log(`            ${v.helpUrl}`);
  }
}

await browser.close();

console.log(
  `\n${scanned} pages scanned, ${violations} violation${violations === 1 ? "" : "s"}\n`,
);

process.exit(violations > 0 ? 1 : 0);
