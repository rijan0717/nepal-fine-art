import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import { chromium } from "playwright";

/**
 * Lighthouse budgets (proposal section 16).
 *
 * Four pages, mobile emulation, and a floor under each category score plus
 * the three metrics a visitor actually feels. Below the floor, this exits
 * non-zero and prints what moved.
 *
 * WHY FLOORS RATHER THAN A TARGET. A budget is only useful if it fails, and
 * a number nobody can hold fails on the first bad afternoon and gets
 * deleted. These sit a little under what the pages score today, so the gate
 * catches a regression — a hero image that stopped being resized, a
 * blocking script, a layout that shifts — without going red because a
 * runner was busy. Raise them when the pages improve; they are a ratchet,
 * not an ambition.
 *
 * THE NUMBERS ARE FROM A LOADED PAGE, NOT AN EMPTY ONE. Each route here is
 * one a visitor reaches cold from a search result, which is where the
 * money is: the home page, the catalogue, the cart and the checkout.
 *
 * It needs the app running:
 *
 *     npm run build && npm start
 *     npm run audit:lighthouse
 */

const BASE = process.env.AUDIT_BASE_URL ?? "http://127.0.0.1:3000";

/**
 * Per-route budgets. Scores are 0–100, metrics are milliseconds except CLS,
 * which is unitless.
 *
 * Checkout is held to a lower performance floor on purpose: it is the one
 * page here that cannot be prerendered — it reads the cart, the account and
 * a live shipping quote — and holding it to the catalogue's number would
 * only teach us to ignore the gate.
 */
const BUDGETS = [
  // Median of three, 17/12/2026, mobile preset: p97 a97 b100 s92.
  {
    path: "/",
    scores: { performance: 80, accessibility: 95, "best-practices": 95, seo: 90 },
    metrics: {
      "largest-contentful-paint": 4000,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 600,
    },
  },
  // p85 a95 b100 s92. The floor is 75: the catalogue streams its
  // results, so its performance number moves more than the others'.
  {
    path: "/artworks",
    scores: { performance: 75, accessibility: 95, "best-practices": 95, seo: 90 },
    metrics: {
      "largest-contentful-paint": 4000,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 600,
    },
  },
  /**
   * p93 a100 b100. No `seo` floor here or on checkout: both pages set
   * `robots: { index: false }` deliberately, and Lighthouse scores a
   * noindex page at 61 whatever else is right. A gate that fires on a
   * decision we made on purpose is a gate people learn to ignore.
   */
  {
    path: "/cart",
    scores: { performance: 80, accessibility: 95, "best-practices": 95 },
    metrics: {
      "largest-contentful-paint": 3500,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 600,
    },
  },
  /**
   * p62 a100 b100, LCP 4.8s, CLS 0.43.
   *
   * The only page here that cannot be prerendered — it reads the cart, the
   * account and a live shipping quote — so its floor is lower by design.
   * The CLS ceiling is NOT a target: 0.43 is poor, the standard is 0.1,
   * and it is a known defect in PROGRESS.md. The number below stops it
   * getting worse while it waits to be fixed.
   */
  {
    path: "/checkout",
    scores: { performance: 55, accessibility: 95, "best-practices": 95 },
    metrics: {
      "largest-contentful-paint": 5500,
      "cumulative-layout-shift": 0.45,
      "total-blocking-time": 800,
    },
  },
];

/**
 * Playwright's own Chromium, named explicitly.
 *
 * Left to find a browser itself, chrome-launcher searches PATH — and under
 * WSL that PATH includes Windows, so it launches `chrome.exe`, which binds
 * its debugging port on the Windows loopback and leaves Lighthouse
 * connecting to a port nothing in Linux is listening on. The symptom is
 * ECONNREFUSED against a port Chrome has just announced it is using.
 *
 * The accessibility audit already installs this binary, so naming it here
 * also means one browser in CI rather than two.
 */
const chrome = await launch({
  chromePath: chromium.executablePath(),
  chromeFlags: [
    "--headless=new",
    // A CI container and WSL both lack a GPU and a large /dev/shm, and
    // Chrome hangs rather than says so when it reaches for either.
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
  ],
});

let failures = 0;

function fmt(id, value) {
  return id === "cumulative-layout-shift"
    ? value.toFixed(3)
    : `${Math.round(value)}ms`;
}

/**
 * Three runs, and the median of each number.
 *
 * A single Lighthouse run on a shared machine is noise: the same page
 * measured twice here scored 62 and 98 for performance, because a throttled
 * trace is at the mercy of whatever else the box is doing. A gate built on
 * one run either fires at random or is set so low it never fires. Three
 * runs and a median is Lighthouse's own advice, and it costs minutes in a
 * step that already needs a build.
 */
const RUNS = Number(process.env.LH_RUNS ?? 3);

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

for (const budget of BUDGETS) {
  const url = `${BASE}${budget.path}`;
  const results = [];

  for (let run = 0; run < RUNS; run += 1) {
    const attempt = await lighthouse(
      url,
      { port: chrome.port, output: "json", logLevel: "error" },
      // The default mobile preset: a mid-range phone on a throttled
      // connection, which is this audience far more often than a desktop.
      undefined,
    );
    if (attempt?.lhr) results.push(attempt.lhr);
  }

  if (results.length === 0) {
    console.log(`  FAIL  ${budget.path} — Lighthouse returned nothing`);
    failures += 1;
    continue;
  }

  const scoreOf = (id) =>
    median(results.map((r) => Math.round((r.categories[id]?.score ?? 0) * 100)));
  const metricOf = (id) => {
    const values = results
      .map((r) => r.audits[id]?.numericValue)
      .filter((v) => v !== undefined);
    return values.length > 0 ? median(values) : undefined;
  };

  const problems = [];

  for (const [id, floor] of Object.entries(budget.scores)) {
    const score = scoreOf(id);
    if (score < floor) problems.push(`${id} ${score} < ${floor}`);
  }

  for (const [id, ceiling] of Object.entries(budget.metrics)) {
    const value = metricOf(id);
    if (value === undefined) continue;
    if (value > ceiling) {
      problems.push(`${id} ${fmt(id, value)} > ${fmt(id, ceiling)}`);
    }
  }

  const summary = Object.keys(budget.scores)
    .map((id) => `${id[0]}${scoreOf(id)}`)
    .join(" ");

  if (problems.length === 0) {
    console.log(`  ok    ${budget.path}  (${summary})`);
    continue;
  }

  failures += problems.length;
  console.log(`  FAIL  ${budget.path}  (${summary})`);
  for (const problem of problems) console.log(`          ${problem}`);
}

await chrome.kill();

console.log(
  `\n${BUDGETS.length} pages measured, median of ${RUNS} runs each, ` +
    `${failures} budget${failures === 1 ? "" : "s"} missed\n`,
);

process.exit(failures > 0 ? 1 : 0);
