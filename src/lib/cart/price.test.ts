import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { cartTotal, priceOf, type CartLine } from "./store";

/**
 * What the cart is willing to add up.
 *
 * The lines live in localStorage, so every value here is one somebody
 * could have typed into dev tools. The server recomputes the real figure
 * from the catalogue before an order is written — these rules are about
 * what the PAGE shows in the meantime, and the page must never show a
 * negative total or the word NaN.
 */

const line = (priceNpr: CartLine["priceNpr"]): CartLine => ({
  artworkId: "a",
  slug: "a",
  titleEn: "A piece",
  titleNe: null,
  priceNpr,
  imageUrl: null,
  addedAt: 0,
});

describe("priceOf", () => {
  it("takes an ordinary price, as a string or a number", () => {
    assert.equal(priceOf(line("34000")), 34000);
    assert.equal(priceOf(line(34000 as unknown as string)), 34000);
  });

  it("treats a missing price as nothing to pay", () => {
    assert.equal(priceOf(line(null)), 0);
  });

  it("refuses a negative price", () => {
    assert.equal(priceOf(line("-5000")), 0);
  });

  it("refuses something that is not a number at all", () => {
    assert.equal(priceOf(line("abc")), 0);
    assert.equal(priceOf(line("")), 0);
  });

  it("refuses infinity, which Number() is happy to produce", () => {
    assert.equal(priceOf(line("1e999")), 0);
  });
});

describe("cartTotal", () => {
  it("adds the lines up", () => {
    assert.equal(cartTotal([line("34000"), line("96000")]), 130000);
  });

  it("is not poisoned by one bad line", () => {
    // The whole reason for `priceOf`: one NaN in a `reduce` makes every
    // figure on the page NaN.
    assert.equal(cartTotal([line("34000"), line("abc")]), 34000);
    assert.equal(cartTotal([line("34000"), line("-99999")]), 34000);
  });

  it("is zero for an empty cart", () => {
    assert.equal(cartTotal([]), 0);
  });
});
