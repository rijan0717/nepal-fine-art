import { readFileSync } from "node:fs";

/**
 * Is this the Node the project is pinned to?
 *
 * `engines` in package.json and `engine-strict` in .npmrc only govern
 * INSTALLS. Neither looks at `npm run build`, which is how a shell running
 * the wrong Node gets seven minutes into a production build before dying
 * on a native module:
 *
 *   The module …/better-sqlite3/build/Release/better_sqlite3.node was
 *   compiled against a different Node.js version using
 *   NODE_MODULE_VERSION 127. This version of Node.js requires
 *   NODE_MODULE_VERSION 147.
 *
 * That is sharp, better-sqlite3 and @node-rs/argon2 — binaries compiled
 * for whichever Node ran `npm install`, loaded by whichever Node is
 * running now. The error names neither the project's version nor the
 * shell's, and says nothing about nvm.
 *
 * So this runs first, costs a few milliseconds, and says which is which.
 * It is wired to `prebuild`, `predev` and `prestart` — the three that
 * take long enough for the difference to matter.
 */

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

const range = pkg.engines?.node;
const current = process.versions.node;

/**
 * Enough semver for the range this project actually declares.
 *
 * `>=22.12.0 <23`, and comparators of that shape. Anything else is passed
 * rather than guessed at — a check that misreads its own rule and stops a
 * build is worse than no check.
 */
function satisfies(version, expression) {
  const parts = version.split(".").map(Number);
  const value = parts[0] * 1e6 + (parts[1] ?? 0) * 1e3 + (parts[2] ?? 0);

  for (const comparator of expression.trim().split(/\s+/)) {
    const match = /^(>=|<=|>|<|=)?v?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(
      comparator,
    );
    if (!match) return true;

    const [, operator = "=", major, minor, patch] = match;
    const bound =
      Number(major) * 1e6 + Number(minor ?? 0) * 1e3 + Number(patch ?? 0);

    const ok =
      operator === ">=" ? value >= bound
      : operator === "<=" ? value <= bound
      : operator === ">" ? value > bound
      : operator === "<" ? value < bound
      : value === bound;

    if (!ok) return false;
  }

  return true;
}

if (range && !satisfies(current, range)) {
  const nvmrc = readFileSync(
    new URL("../.nvmrc", import.meta.url),
    "utf8",
  ).trim();

  console.error(`
  This project runs on Node ${range}. This shell is Node v${current}.

  Stopping here rather than at the first native module. sharp,
  better-sqlite3 and @node-rs/argon2 are compiled against one Node ABI
  when they are installed, and loading them under another fails halfway
  through a build with an error that names neither version.

      nvm install ${nvmrc} && nvm use      # .nvmrc says ${nvmrc}

  If this shell has no nvm, /usr/bin/node may already be the right one:
  \`nvm deactivate\` falls back to it.

  To move for good: nvm alias default ${nvmrc}

  And if node_modules was installed by the other Node, rebuild it once:

      npm rebuild
`);
  process.exit(1);
}
