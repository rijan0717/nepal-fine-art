/**
 * Resolver stubs, so this project's server modules load under plain Node.
 *
 * `import "server-only"` is a guard Next resolves at bundle time: an alias
 * in the bundler, not a package this project installs, so under Node it is
 * simply missing. The code under test IS server code — the one place that
 * import is meant to be allowed — so resolving it to an empty module is
 * exactly what Next's own alias does for a Server Component.
 *
 * Two mechanisms, because the modules arrive by two routes. tsx compiles
 * `.ts` to CommonJS (this package is not `"type": "module"`), and its
 * `require` path does not go through the ESM resolve hooks, so the CJS
 * resolver is patched as well. Registering only one of them silently
 * covers half the graph.
 *
 * Nothing else is stubbed. `next/headers` in particular is left alone: an
 * action that reaches for a cookie outside a request should fail the test
 * loudly rather than quietly read a fake one.
 */
import Module from "node:module";
import { register } from "node:module";
import { fileURLToPath } from "node:url";

const STUBBED = new Set(["server-only", "client-only"]);

const EMPTY_CJS = fileURLToPath(
  new URL("./empty-module.cjs", import.meta.url),
);

const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (STUBBED.has(request)) return EMPTY_CJS;
  return resolveFilename.call(this, request, ...rest);
};

register("./node-stubs-hooks.mjs", import.meta.url);
