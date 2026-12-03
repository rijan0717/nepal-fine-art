import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  CERTIFICATE_PATTERN,
  generateVerificationCode,
  isValidVerificationCode,
  normaliseVerificationCode,
} from "./codes";

/**
 * A verification code is read off a printed card, often by somebody who
 * is not the buyer and has no other way to check the work — a resale, an
 * insurer, an heir. If they mistype it and get "not found", they conclude
 * the certificate is fake. So the forgiving normalisation and the
 * lookalike-free alphabet are the feature, not polish.
 */
describe("certificate codes", () => {
  it("matches the documented shape", () => {
    for (let i = 0; i < 50; i += 1) {
      assert.match(generateVerificationCode(), CERTIFICATE_PATTERN);
    }
  });

  it("uses no character that is easily misread", () => {
    const forbidden = /[IOSZUV]/;
    for (let i = 0; i < 400; i += 1) {
      const body = generateVerificationCode().slice("NFA-C-".length);
      assert.doesNotMatch(body, forbidden, `${body} contains a lookalike`);
    }
  });

  it("does not repeat itself in a thousand draws", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i += 1) seen.add(generateVerificationCode());
    assert.equal(seen.size, 1000);
  });

  it("accepts the code back however it is typed", () => {
    const canonical = "NFA-C-AB34-CD67";
    for (const typed of [
      "NFA-C-AB34-CD67",
      "nfa-c-ab34-cd67",
      "  NFA C AB34 CD67 ",
      "AB34CD67",
      "ab34 cd67",
      "NFAC-AB34-CD67",
      "nfacab34cd67",
    ]) {
      assert.equal(
        normaliseVerificationCode(typed),
        canonical,
        `failed on "${typed}"`,
      );
    }
  });

  it("does not turn nonsense into a valid-looking code", () => {
    assert.equal(isValidVerificationCode(normaliseVerificationCode("hello")), false);
    assert.equal(isValidVerificationCode(normaliseVerificationCode("")), false);
    assert.equal(isValidVerificationCode(normaliseVerificationCode("NFA-C-")), false);
  });

  it("round-trips everything it generates", () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateVerificationCode();
      assert.equal(normaliseVerificationCode(code), code);
      assert.ok(isValidVerificationCode(code));
    }
  });

  it("is distinguishable from an order number", () => {
    // Both are printed; confusing the two sends someone to the wrong form.
    const code = generateVerificationCode();
    assert.ok(code.startsWith("NFA-C-"));
    assert.ok(!/^NFA-\d{4}-/.test(code));
  });
});
