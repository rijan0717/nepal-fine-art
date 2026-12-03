import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  generateOrderNo,
  isValidOrderNo,
  normaliseOrderNo,
  ORDER_NO_PATTERN,
} from "./order-number";

describe("order numbers", () => {
  it("matches the documented shape", () => {
    const orderNo = generateOrderNo(new Date("2026-12-03T00:00:00Z"));
    assert.match(orderNo, ORDER_NO_PATTERN);
    assert.ok(orderNo.startsWith("NFA-2612-"));
  });

  it("uses no character that is easily misread", () => {
    // I/1, O/0, S/5, Z/2, U/V are excluded so a number read down a phone
    // line or written on a courier slip survives the trip.
    const forbidden = /[IOSZUV]/;
    for (let i = 0; i < 400; i += 1) {
      const suffix = generateOrderNo().split("-")[2];
      assert.doesNotMatch(suffix, forbidden, `${suffix} contains a lookalike`);
    }
  });

  it("does not repeat itself in a thousand draws", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i += 1) seen.add(generateOrderNo());
    assert.equal(seen.size, 1000);
  });

  it("pads a single-digit month", () => {
    const orderNo = generateOrderNo(new Date("2027-01-09T00:00:00Z"));
    assert.ok(orderNo.startsWith("NFA-2701-"));
  });

  it("accepts the number back however the customer types it", () => {
    const canonical = "NFA-2612-ABC349";
    for (const typed of [
      "NFA-2612-ABC349",
      "nfa-2612-abc349",
      "  NFA 2612 ABC349  ",
      "2612ABC349",
      "nfa2612abc349",
      "NFA--2612--ABC349",
    ]) {
      assert.equal(normaliseOrderNo(typed), canonical, `failed on "${typed}"`);
    }
  });

  it("does not turn nonsense into a valid-looking number", () => {
    assert.equal(isValidOrderNo(normaliseOrderNo("hello")), false);
    assert.equal(isValidOrderNo(normaliseOrderNo("")), false);
    assert.equal(isValidOrderNo(normaliseOrderNo("NFA-")), false);
  });

  it("round-trips everything it generates", () => {
    for (let i = 0; i < 200; i += 1) {
      const orderNo = generateOrderNo();
      assert.equal(normaliseOrderNo(orderNo), orderNo);
      assert.ok(isValidOrderNo(orderNo));
    }
  });
});
