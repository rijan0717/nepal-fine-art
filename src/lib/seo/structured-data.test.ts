import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { jsonLdScript } from "./structured-data";

/**
 * The JSON-LD blocks are written with `dangerouslySetInnerHTML`, and the
 * copy inside them is free text an editor — or, through an accepted
 * translation suggestion, any visitor — can supply. `JSON.stringify` alone
 * escapes nothing an HTML parser reads, so these are the cases that decide
 * whether a description can close the script block it sits in.
 */
describe("jsonLdScript", () => {
  const CLOSER = `</${"script"}>`;
  const OPENER = `<${"script"}>`;

  it("leaves no tag an HTML parser would act on", () => {
    const out = jsonLdScript({
      description: `Everest.${CLOSER}${OPENER}alert(1)${CLOSER}`,
    });
    assert.equal(out.includes(CLOSER), false);
    assert.equal(out.includes(OPENER), false);
    assert.equal(/[<>]/.test(out.replace(/"/g, "")), false);
  });

  it("escapes an ampersand, which an entity could otherwise hide behind", () => {
    assert.equal(jsonLdScript({ a: "oils & acrylic" }).includes("&"), false);
  });

  it("escapes the line separators that are legal in JSON and not in script", () => {
    const out = jsonLdScript({ a: "one two three" });
    assert.equal(out.includes(" "), false);
    assert.equal(out.includes(" "), false);
  });

  it("parses back to exactly what went in, so a crawler reads the same text", () => {
    const value = {
      "@type": "VisualArtwork",
      name: `A ${CLOSER} view`,
      description: "Oils & acrylic — <strong>bold</strong> next",
      price: 48000,
    };
    assert.deepEqual(JSON.parse(jsonLdScript(value)), value);
  });

  it("handles Devanagari untouched", () => {
    const value = { name: "हिमाल" };
    assert.deepEqual(JSON.parse(jsonLdScript(value)), value);
  });
});
