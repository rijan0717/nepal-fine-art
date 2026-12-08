import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { discountFor } from "./discount";

describe("working out a discount", () => {
  it("takes the percentage off the old price, not the new one", () => {
    // 2,65,000 down to 2,20,000 is 17% off the original, not 20% on.
    const d = discountFor(220000, 265000);
    assert.equal(d?.percent, 17);
    assert.equal(d?.savingNpr, 45000);
  });

  it("rounds to a whole percent", () => {
    assert.equal(discountFor(999, 1000)?.percent ?? null, null); // 0.1% → nothing
    assert.equal(discountFor(900, 1000)?.percent, 10);
  });

  it("refuses a price on request", () => {
    assert.equal(discountFor(null, 265000), null);
    assert.equal(discountFor(220000, null), null);
  });

  it("refuses a 'was' that is not above the asking price", () => {
    // The usual way a discount badge starts lying: the piece is repriced
    // upward and nobody clears the old figure.
    assert.equal(discountFor(265000, 265000), null);
    assert.equal(discountFor(265000, 200000), null);
  });

  it("refuses a saving too small to be worth a badge", () => {
    assert.equal(discountFor(99999, 100000), null);
  });

  it("refuses a free or negative price, which is a typo not a sale", () => {
    assert.equal(discountFor(0, 100000), null);
    assert.equal(discountFor(-5, 100000), null);
  });

  it("ignores nonsense rather than rendering NaN", () => {
    assert.equal(discountFor(Number.NaN, 1000), null);
    assert.equal(discountFor(1000, Number.POSITIVE_INFINITY), null);
  });
});
