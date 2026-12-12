import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  ALL_DISTRICTS,
  codAvailable,
  DISTRICTS,
  isValidNepaliPhone,
  PROVINCES,
  provinceOf,
  quoteShipping,
  RATES,
  zoneFor,
} from "./nepal";

describe("Nepal geography", () => {
  it("has all 77 districts across 7 provinces", () => {
    assert.equal(PROVINCES.length, 7);
    assert.equal(ALL_DISTRICTS.length, 77);
  });

  it("lists no district twice", () => {
    assert.equal(new Set(ALL_DISTRICTS).size, ALL_DISTRICTS.length);
  });

  it("gives every province a district list", () => {
    for (const province of PROVINCES) {
      assert.ok(
        DISTRICTS[province.code]?.length > 0,
        `${province.nameEn} has no districts`,
      );
    }
  });

  it("round-trips every district back to its own province", () => {
    for (const province of PROVINCES) {
      for (const district of DISTRICTS[province.code]) {
        assert.equal(
          provinceOf(district),
          province.code,
          `${district} did not resolve back to ${province.nameEn}`,
        );
      }
    }
  });

  it("returns null for a district that does not exist", () => {
    // The checkout action relies on this to reject a forged pairing.
    assert.equal(provinceOf("Nowhere"), null);
    assert.equal(provinceOf(""), null);
  });
});

describe("delivery zones", () => {
  it("treats the three valley districts as the valley", () => {
    assert.equal(zoneFor("Kathmandu"), "VALLEY");
    assert.equal(zoneFor("Lalitpur"), "VALLEY");
    assert.equal(zoneFor("Bhaktapur"), "VALLEY");
  });

  it("treats everywhere else as domestic", () => {
    assert.equal(zoneFor("Jhapa"), "DOMESTIC");
    assert.equal(zoneFor("Kaski"), "DOMESTIC");
    assert.equal(zoneFor("Humla"), "DOMESTIC");
  });
});

describe("shipping quote", () => {
  it("charges the base rate for a single piece", () => {
    assert.equal(quoteShipping("Kathmandu", 1, 10_000).amountNpr, 500);
    assert.equal(quoteShipping("Jhapa", 1, 10_000).amountNpr, 1_200);
  });

  it("adds the per-item rate only for pieces beyond the first", () => {
    assert.equal(quoteShipping("Kathmandu", 3, 10_000).amountNpr, 500 + 250 * 2);
    assert.equal(quoteShipping("Jhapa", 2, 10_000).amountNpr, 1_200 + 600);
  });

  it("never charges for an empty quote", () => {
    // Zero items must not produce a negative line through Math.max.
    assert.ok(quoteShipping("Kathmandu", 0, 0).amountNpr >= 0);
  });

  it("waives the charge above the free threshold", () => {
    const threshold = RATES.VALLEY.freeOverNpr!;
    const quote = quoteShipping("Kathmandu", 2, threshold);
    assert.equal(quote.free, true);
    assert.equal(quote.amountNpr, 0);

    // One rupee below it is still charged.
    assert.equal(quoteShipping("Kathmandu", 2, threshold - 1).free, false);
  });

  it("quotes a delivery estimate in both languages", () => {
    const quote = quoteShipping("Kathmandu", 1, 1000);
    assert.ok(quote.etaEn.length > 0);
    assert.ok(quote.etaNe.length > 0);
    assert.notEqual(quote.etaEn, quote.etaNe);
  });
});

describe("cash on delivery", () => {
  /**
   * The zone and value bounds were removed when bank transfer was, because
   * with nothing to fall back to they stopped narrowing a choice and
   * started deciding whether a piece could be bought at all. This test is
   * what fails if one is reintroduced without a second payment method.
   */
  it("is offered everywhere, at any value", () => {
    assert.equal(codAvailable(), true);
  });
});

describe("phone numbers", () => {
  it("accepts a Nepali mobile in the forms people write it", () => {
    assert.ok(isValidNepaliPhone("9841234567"));
    assert.ok(isValidNepaliPhone("+977 9841234567"));
    assert.ok(isValidNepaliPhone("977-98-412-34567".replace(/-/g, "")));
    assert.ok(isValidNepaliPhone("9761234567"));
  });

  it("accepts a landline, since older buyers still give one", () => {
    assert.ok(isValidNepaliPhone("014123456"));
  });

  it("refuses what is plainly not a number", () => {
    assert.equal(isValidNepaliPhone(""), false);
    assert.equal(isValidNepaliPhone("call me"), false);
    assert.equal(isValidNepaliPhone("98412345678901234"), false);
  });
});
