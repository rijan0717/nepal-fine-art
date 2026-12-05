import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { approximate, formatMoney, parseNrbRates } from "./rates";

/**
 * The whole table, not just the dollar.
 *
 * Its own file beside fx.test.ts, which covers the single-currency
 * parser the switcher was built on top of. The way this one goes wrong
 * quietly is the `unit` field: NRB quotes the dollar per 1, the yen per
 * 10 and the Indian rupee per 100. Get it wrong and a painting is priced
 * at a hundred times, or a hundredth of, its worth — which looks like a
 * plausible number rather than like a bug.
 */

const manyCurrencies = {
  data: {
    payload: {
      date: "2026-12-04",
      rates: [
        { currency: { iso3: "INR", name: "Indian Rupee", unit: 100 }, sell: "160.15" },
        { currency: { iso3: "USD", name: "U.S. Dollar", unit: 1 }, sell: "149.04" },
        { currency: { iso3: "GBP", name: "Pound Sterling", unit: 1 }, sell: "188.90" },
        { currency: { iso3: "JPY", name: "Japanese Yen", unit: 10 }, sell: "9.56" },
      ],
    },
  },
};

describe("reading every offered currency from one payload", () => {
  it("prices each currency per single unit, whatever it was quoted in", () => {
    const table = parseNrbRates(manyCurrencies);
    assert.ok(table);
    assert.equal(table.npr.USD, 149.04);
    assert.equal(table.npr.GBP, 188.9);
    // Quoted per 100, so one Indian rupee is 1.6015 NPR.
    assert.ok(Math.abs(table.npr.INR! - 1.6015) < 1e-9);
    // Quoted per 10.
    assert.ok(Math.abs(table.npr.JPY! - 0.956) < 1e-9);
  });

  it("carries the publication date and the source through", () => {
    const table = parseNrbRates(manyCurrencies);
    assert.ok(table);
    assert.equal(table.publishedOn, "2026-12-04");
    assert.equal(table.source, "nrb");
  });

  it("leaves out a currency the bank did not quote", () => {
    const table = parseNrbRates(manyCurrencies);
    assert.ok(table);
    assert.equal(table.npr.CAD, undefined);
  });

  it("drops one implausible row without losing the rest", () => {
    // A yen at 9.56 rupees means the unit was ignored. That row goes; the
    // dollar beside it stays, because one odd row from the central bank
    // should cost that one currency and not the other seven.
    const table = parseNrbRates({
      data: {
        payload: {
          date: "2026-12-04",
          rates: [
            { currency: { iso3: "JPY", unit: 1 }, sell: "9.56" },
            { currency: { iso3: "USD", unit: 1 }, sell: "149.04" },
          ],
        },
      },
    });
    assert.ok(table);
    assert.equal(table.npr.JPY, undefined);
    assert.equal(table.npr.USD, 149.04);
  });

  it("returns null when no row survives", () => {
    assert.equal(parseNrbRates({ data: { payload: { rates: [] } } }), null);
    assert.equal(parseNrbRates({}), null);
    assert.equal(parseNrbRates(null), null);
  });

  it("reads a range, which comes back as an array", () => {
    const table = parseNrbRates({
      data: { payload: [manyCurrencies.data.payload] },
    });
    assert.ok(table);
    assert.equal(table.npr.USD, 149.04);
  });
});

describe("rounding a converted amount for reading", () => {
  it("agrees with the dollar rule it generalises", () => {
    // 45,000 NPR / 149.04 = 301.9, and 265,000 / 149.04 = 1778.0 — the
    // two cases fx.test.ts pins for approximateUsd.
    assert.equal(approximate(301.9), 300);
    assert.equal(approximate(1778.0), 1800);
  });

  it("holds to two significant figures at yen magnitudes", () => {
    // Rounding 1,935,421 yen to the nearest hundred, as the dollar rule
    // would, claims a precision the rate has never had.
    assert.equal(approximate(1_935_421), 1_900_000);
  });

  it("never returns a negative or a NaN", () => {
    assert.equal(approximate(0), 0);
    assert.equal(approximate(-5), 0);
    assert.equal(approximate(Number.NaN), 0);
  });
});

describe("formatting an amount for display", () => {
  it("uses the currency's own symbol and no decimals", () => {
    assert.equal(formatMoney(1200, "USD", "en"), "$1,200");
    assert.equal(formatMoney(1200, "GBP", "en"), "£1,200");
  });

  it("formats a yen amount without inventing decimals it does not use", () => {
    assert.equal(formatMoney(1_900_000, "JPY", "en"), "¥1,900,000");
  });
});
