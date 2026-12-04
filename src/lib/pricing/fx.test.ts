import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { approximateUsd, formatUsd, parseNrb } from "./rates";

/**
 * The parser, not the fetch.
 *
 * `parseNrb` exists as its own export precisely so this can be tested
 * without a network and without a central bank — and because the bug that
 * actually happened was a parse, not a request: the payload comes back as
 * an object for a single date and an array for a range, and assuming the
 * array meant no price was shown at all.
 */

const oneDay = {
  data: {
    payload: {
      date: "2026-12-04",
      rates: [
        { currency: { iso3: "INR", name: "Indian Rupee", unit: 100 }, buy: "160.00", sell: "160.15" },
        { currency: { iso3: "USD", name: "U.S. Dollar", unit: 1 }, buy: "148.44", sell: "149.04" },
      ],
    },
  },
};

describe("the NRB rate parser", () => {
  it("reads a single day, which comes back as an object", () => {
    const rate = parseNrb(oneDay);
    assert.ok(rate);
    assert.equal(rate.nprPerUsd, 149.04);
    assert.equal(rate.publishedOn, "2026-12-04");
    assert.equal(rate.source, "nrb");
  });

  it("reads a range, which comes back as an array", () => {
    const rate = parseNrb({ data: { payload: [oneDay.data.payload] } });
    assert.ok(rate);
    assert.equal(rate.nprPerUsd, 149.04);
  });

  it("divides by the quoted unit", () => {
    // The yen is quoted per 100. Taking `sell` at face value would value a
    // painting at a hundred times its price.
    const rate = parseNrb({
      data: {
        payload: {
          date: "2026-12-04",
          rates: [
            { currency: { iso3: "USD", unit: 10 }, buy: "1484.4", sell: "1490.4" },
          ],
        },
      },
    });
    assert.ok(rate);
    // Not `equal`: 1490.4 / 10 is 149.04000000000002 in binary floating
    // point, and a test that pretends otherwise is testing the arithmetic
    // of the language rather than this parser.
    assert.ok(Math.abs(rate.nprPerUsd - 149.04) < 1e-9);
  });

  it("refuses a rate outside any plausible range", () => {
    // A parse that went wrong is indistinguishable from a real number
    // until you ask whether it is plausible. Ten rupees to the dollar
    // would put a 200,000 rupee painting at twenty thousand dollars.
    const rate = parseNrb({
      data: {
        payload: { date: "x", rates: [{ currency: { iso3: "USD", unit: 1 }, sell: "4.2" }] },
      },
    });
    assert.equal(rate, null);
  });

  it("returns null rather than throwing on anything unexpected", () => {
    for (const body of [null, undefined, {}, { data: {} }, { data: { payload: {} } }, "nonsense"]) {
      assert.equal(parseNrb(body), null);
    }
  });

  it("returns null when the dollar is simply absent", () => {
    const rate = parseNrb({
      data: {
        payload: {
          date: "x",
          rates: [{ currency: { iso3: "INR", unit: 100 }, sell: "160.15" }],
        },
      },
    });
    assert.equal(rate, null);
  });
});

describe("the approximate conversion", () => {
  const rate = { nprPerUsd: 149.04, publishedOn: null, source: "fixed" as const };

  it("rounds small amounts to the nearest ten", () => {
    // 45,000 / 149.04 = 301.9 → 300
    assert.equal(approximateUsd(45_000, rate), 300);
  });

  it("rounds larger amounts to the nearest hundred", () => {
    // 265,000 / 149.04 = 1778.0 → 1800
    assert.equal(approximateUsd(265_000, rate), 1800);
  });

  it("never claims more precision than the rate has", () => {
    // The point of rounding: nobody should be able to hold the gallery to
    // a cent on a courtesy conversion.
    assert.equal(formatUsd(approximateUsd(185_000, rate)), "US$1,200");
  });
});
