/** The resolve hook registered by `node-stubs.mjs`. */
const EMPTY = new URL("./empty-module.mjs", import.meta.url).href;

const STUBBED = new Set(["server-only", "client-only"]);

export async function resolve(specifier, context, nextResolve) {
  if (STUBBED.has(specifier)) return { url: EMPTY, shortCircuit: true };
  return nextResolve(specifier, context);
}
