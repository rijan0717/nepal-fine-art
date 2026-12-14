import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  email,
  firstProblem,
  maxLength,
  minLength,
  nepaliPhone,
  optional,
  pattern,
  phoneNumber,
  positiveAmount,
  required,
} from "./validation";

/**
 * The rules, not the hook.
 *
 * Every message a visitor reads comes out of these four lines of logic,
 * and they are the half of the form that can be tested without a
 * browser. The hook around them is state plumbing.
 */

describe("required", () => {
  const rule = required("Needed.");

  it("accepts anything with a character in it", () => {
    assert.equal(rule("a"), null);
    assert.equal(rule("  a  "), null);
  });

  it("refuses empty and whitespace alike", () => {
    assert.equal(rule(""), "Needed.");
    assert.equal(rule("   "), "Needed.");
    assert.equal(rule("\n\t"), "Needed.");
  });
});

describe("email", () => {
  const rule = email("Bad address.");

  it("accepts ordinary addresses", () => {
    assert.equal(rule("sita@example.com"), null);
    assert.equal(rule("sita.rai+gallery@mail.example.co.uk"), null);
    assert.equal(rule("  sita@example.com  "), null);
  });

  it("refuses what is plainly not one", () => {
    // The case from the screenshot that started this: a word.
    assert.equal(rule("sada"), "Bad address.");
    assert.equal(rule("sita@"), "Bad address.");
    assert.equal(rule("@example.com"), "Bad address.");
    assert.equal(rule("sita@example"), "Bad address.");
    assert.equal(rule("sita example.com"), "Bad address.");
    assert.equal(rule(""), "Bad address.");
  });
});

describe("minLength and maxLength", () => {
  it("measure the trimmed value, not the typed one", () => {
    assert.equal(minLength(3, "Short.")("  ab  "), "Short.");
    assert.equal(minLength(3, "Short.")("  abc  "), null);
    assert.equal(maxLength(3, "Long.")("  abcd  "), "Long.");
    assert.equal(maxLength(3, "Long.")("abc"), null);
  });
});

describe("optional", () => {
  const rule = optional(email("Bad address."));

  it("lets an empty value through", () => {
    assert.equal(rule(""), null);
    assert.equal(rule("   "), null);
  });

  it("still judges a value that is there", () => {
    assert.equal(rule("nonsense"), "Bad address.");
    assert.equal(rule("sita@example.com"), null);
  });
});

describe("nepaliPhone", () => {
  const rule = nepaliPhone("Bad number.");

  it("accepts a mobile, with or without the country code", () => {
    assert.equal(rule("9841234567"), null);
    assert.equal(rule("+977 9841234567"), null);
  });

  it("refuses a number that is too short to be one", () => {
    assert.equal(rule("12345"), "Bad number.");
    assert.equal(rule(""), "Bad number.");
  });
});

describe("phoneNumber", () => {
  const rule = phoneNumber("Bad number.");

  it("accepts a Nepali number as anyone writes it", () => {
    assert.equal(rule("9841234567"), null);
    assert.equal(rule("+977 984-123-4567"), null);
    assert.equal(rule("01-4123456"), null);
  });

  it("accepts an international number, because enquiries come from abroad", () => {
    // The whole reason this is not `nepaliPhone`: a collector in London
    // asking about a painting is not a delivery address.
    assert.equal(rule("+44 20 7946 0958"), null);
    assert.equal(rule("+1 (415) 555-0132"), null);
  });

  it("refuses what could not be a number", () => {
    assert.equal(rule(""), "Bad number.");
    assert.equal(rule("12345"), "Bad number.");
    assert.equal(rule("call me"), "Bad number.");
    assert.equal(rule("9841234567890123456"), "Bad number.");
  });
});

describe("positiveAmount", () => {
  const rule = positiveAmount("Above zero, please.");

  it("accepts a real offer", () => {
    assert.equal(rule("5000"), null);
    assert.equal(rule(" 5000 "), null);
  });

  it("refuses nothing, zero and a negative", () => {
    // `min="1"` on the input is not a check once `noValidate` is set, and
    // the server drops a non-positive offer silently.
    assert.equal(rule(""), "Above zero, please.");
    assert.equal(rule("0"), "Above zero, please.");
    assert.equal(rule("-5000"), "Above zero, please.");
    assert.equal(rule("lots"), "Above zero, please.");
  });
});

describe("pattern", () => {
  const rule = pattern(/^NFA-\d{4}-[A-Z0-9]{4,8}$/i, "Not an order number.");

  it("accepts an order number as the confirmation prints it", () => {
    assert.equal(rule("NFA-2026-7KQ4M2"), null);
    assert.equal(rule("nfa-2026-7kq4m2"), null);
  });

  it("refuses a near miss", () => {
    assert.equal(rule("NFA-26-7KQ4M2"), "Not an order number.");
    assert.equal(rule("2026-7KQ4M2"), "Not an order number.");
  });
});

describe("firstProblem", () => {
  const rules = [required("Needed."), email("Bad address.")];

  it("reports the first failure and stops", () => {
    // Not "Needed. Bad address." — a field with two complaints under it
    // is a field nobody finishes reading.
    assert.equal(firstProblem(rules, ""), "Needed.");
    assert.equal(firstProblem(rules, "sada"), "Bad address.");
  });

  it("is silent when every rule passes", () => {
    assert.equal(firstProblem(rules, "sita@example.com"), null);
  });
});
