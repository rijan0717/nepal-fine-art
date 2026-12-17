import { createServer } from "node:net";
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
 * deleted. These catch a regression — a hero image that stopped being
 * resized, a blocking script, a layout that shifts — without going red
 * because a runner was busy.
 *
 * WHICH IS WHY TWO KINDS OF NUMBER ARE HELD DIFFERENTLY. The accessibility,
 * best-practices and SEO scores, and CLS, are properties of the markup:
 * they come back the same on a quiet machine and a loaded one, so they sit
 * just under today's values and a point of drift fails the run. The
 * performance score, LCP and TBT are a stopwatch held against a throttled
 * trace, and the same page measured here has scored 97 and 70 twenty
 * minutes apart with nothing changed between them. Gating those on today's
 * value would mean a red build most afternoons, so they are set to catch a
 * collapse — a page that doubled in weight — and not drift. The run prints
 * every score either way, which is where drift is actually read.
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
 * Checkout is held to a lower performance floor and a higher LCP ceiling
 * on purpose: it is the one page here that cannot be prerendered — it
 * reads the cart, the account and a live shipping quote.
 */
const BUDGETS = [
  // Median of three, 17/12/2026, mobile preset: p97 a97 b100 s92.
  {
    path: "/",
    scores: { performance: 55, accessibility: 95, "best-practices": 95, seo: 90 },
    metrics: {
      "largest-contentful-paint": 6000,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 2000,
    },
  },
  // p85 a95 b100 s92 on a quiet machine, p70 on a busy one — the widest
  // spread of the four, because the catalogue streams its results.
  {
    path: "/artworks",
    scores: { performance: 55, accessibility: 95, "best-practices": 95, seo: 90 },
    metrics: {
      "largest-contentful-paint": 6000,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 2000,
    },
  },
  /**
   * p88–93 a100 b100. No `seo` floor here or on checkout: both pages set
   * `robots: { index: false }` deliberately, and Lighthouse scores a
   * noindex page at 61 whatever else is right. A gate that fires on a
   * decision we made on purpose is a gate people learn to ignore.
   */
  {
    path: "/cart",
    scores: { performance: 55, accessibility: 95, "best-practices": 95 },
    metrics: {
      "largest-contentful-paint": 6000,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 2000,
    },
  },
  /**
   * p62–71 a100 b100, LCP 4.8s.
   *
   * The only page here that cannot be prerendered — it reads the cart, the
   * account and a live shipping quote — so it is the slowest of the four
   * and its LCP ceiling is higher.
   *
   * Its CLS is held to the same 0.1 as everywhere else, and that one is a
   * real gate rather than a formality: the footer used to drop the height
   * of the whole form when the cart arrived from browser storage, which
   * measured 0.43. The form now holds its shape until the cart is
   * readable, and this is the number that notices if it stops.
   */
  {
    path: "/checkout",
    scores: { performance: 45, accessibility: 95, "best-practices": 95 },
    metrics: {
      "largest-contentful-paint": 7000,
      "cumulative-layout-shift": 0.1,
      "total-blocking-time": 2500,
    },
  },
];

/**
 * Chromium, launched by Playwright and handed to Lighthouse by port.
 *
 * chrome-launcher is the usual way to do this and it is wrong here twice
 * over, both times because it detects WSL and assumes it should drive the
 * Windows side: it finds `chrome.exe` on the inherited Windows PATH and
 * then waits for a debugging port that nothing in Linux is listening on,
 * and it writes its profile to a Windows temp path that Linux reads as one
 * long filename — creating a directory called
 * `\wsl.localhostUbuntu	mplighthouse-…` in the working directory,
 * which is to say in the repository, where the next `next build` dies
 * scanning the socket inside it.
 *
 * Playwright is already here for the accessibility audit, it knows where
 * its own Linux binary is, and it cleans up its profile. Lighthouse only
 * ever wanted a debugging port.
 */
const port = await new Promise((resolve, reject) => {
  // Port 0 asks the OS for a free one, which is the only way to avoid
  // racing another process for a fixed number.
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const { port: free } = probe.address();
    probe.close(() => resolve(free));
  });
});

const browser = await chromium.launch({
  args: [
    `--remote-debugging-port=${port}`,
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
      { port, output: "json", logLevel: "error" },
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

await browser.close();

console.log(
  `\n${BUDGETS.length} pages measured, median of ${RUNS} runs each, ` +
    `${failures} budget${failures === 1 ? "" : "s"} missed\n`,
);

process.exit(failures > 0 ? 1 : 0);
