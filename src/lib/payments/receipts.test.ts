import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  ACCEPTED_RECEIPT_TYPES,
  MAX_RECEIPT_BYTES,
} from "./constants";

/**
 * A payment receipt is a financial document with an account number on it.
 * These pin down the two decisions that keep one from leaking: what may be
 * uploaded, and how big it may be.
 */
describe("receipt limits", () => {
  it("accepts the formats a banking app produces", () => {
    for (const type of ["image/jpeg", "image/png", "application/pdf"]) {
      assert.ok(
        (ACCEPTED_RECEIPT_TYPES as readonly string[]).includes(type),
        `${type} should be accepted`,
      );
    }
  });

  it("accepts HEIC, because that is what an iPhone screenshot is", () => {
    assert.ok((ACCEPTED_RECEIPT_TYPES as readonly string[]).includes("image/heic"));
  });

  it("does not accept SVG or HTML", () => {
    // Both are script containers; neither is ever a bank slip.
    for (const type of ["image/svg+xml", "text/html", "application/xhtml+xml"]) {
      assert.ok(
        !(ACCEPTED_RECEIPT_TYPES as readonly string[]).includes(type),
        `${type} must not be accepted`,
      );
    }
  });

  it("allows a phone photo without allowing an archive", () => {
    assert.ok(MAX_RECEIPT_BYTES >= 5 * 1024 * 1024);
    assert.ok(MAX_RECEIPT_BYTES <= 20 * 1024 * 1024);
  });
});
