import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  COLOUR_FAMILIES,
  MAX_FAMILIES,
  familyFor,
  parseColourFamily,
  rankFamilies,
  rgbToHsl,
  type ColourFamily,
} from "./palette";

/**
 * The bucketing is the whole feature: an exact dominant colour would give a
 * hundred near-identical browns and nobody would browse them. These cases are
 * the boundaries that decide whether a visitor finds what they expect, so
 * they are pinned rather than left to be re-derived by eye later.
 */
describe("colour families", () => {
  it("sorts obvious colours into the family a visitor would name", () => {
    const cases: [number, number, number, ColourFamily][] = [
      [220, 30, 40, "red"],
      [230, 120, 30, "orange"],
      [210, 175, 40, "gold"],
      [60, 140, 70, "green"],
      [30, 140, 135, "teal"],
      [40, 90, 170, "blue"],
      [110, 70, 180, "violet"],
      [200, 70, 140, "pink"],
    ];

    for (const [r, g, b, expected] of cases) {
      assert.equal(familyFor(r, g, b), expected, `rgb(${r},${g},${b})`);
    }
  });

  it("files dark and muted warm tones as brown, not orange", () => {
    // The case the feature exists for: earth, timber and old thangka ground
    // share orange's hue and are not what anyone means by "orange".
    assert.equal(familyFor(92, 62, 38), "brown");
    assert.equal(familyFor(120, 90, 60), "brown");
    // Bright and saturated at the same hue is still orange.
    assert.equal(familyFor(235, 125, 25), "orange");
  });

  it("separates the neutrals, and does not call a washed-out pixel blue", () => {
    assert.equal(familyFor(10, 10, 12), "black");
    assert.equal(familyFor(130, 128, 125), "grey");
    assert.equal(familyFor(246, 245, 243), "cream");
    // Barely-there hue: saturation decides before the hue ranges are read.
    assert.equal(familyFor(140, 142, 148), "grey");
  });

  it("treats unprimed canvas and handmade paper as cream", () => {
    assert.equal(familyFor(232, 220, 195), "cream");
    assert.equal(familyFor(240, 232, 212), "cream");
  });

  it("gives every family a swatch and no duplicates", () => {
    const families = COLOUR_FAMILIES.map((c) => c.family);
    assert.equal(new Set(families).size, families.length);
    for (const { swatch } of COLOUR_FAMILIES) {
      assert.match(swatch, /^#[0-9a-f]{6}$/);
    }
  });

  it("round-trips its own swatches back to their own family", () => {
    // A swatch that does not classify as the family it represents would be
    // a chip whose colour contradicts the results behind it.
    for (const { family, swatch } of COLOUR_FAMILIES) {
      const r = parseInt(swatch.slice(1, 3), 16);
      const g = parseInt(swatch.slice(3, 5), 16);
      const b = parseInt(swatch.slice(5, 7), 16);
      assert.equal(familyFor(r, g, b), family, `${family} swatch ${swatch}`);
    }
  });

  it("converts to HSL with hue in degrees", () => {
    assert.deepEqual(rgbToHsl(255, 0, 0), { h: 0, s: 1, l: 0.5 });
    const grey = rgbToHsl(128, 128, 128);
    assert.equal(grey.s, 0);
  });
});

describe("ranking the families of one image", () => {
  const counts = (entries: [ColourFamily, number][]) =>
    new Map<ColourFamily, number>(entries);

  it("keeps the families with real presence and drops stray pixels", () => {
    const ranked = rankFamilies(
      counts([
        ["blue", 600],
        ["cream", 300],
        ["pink", 4], // a few stray pixels must not reach the pink filter
      ]),
      904,
    );
    assert.deepEqual(ranked, ["blue", "cream"]);
  });

  it("orders by coverage", () => {
    const ranked = rankFamilies(
      counts([
        ["green", 200],
        ["brown", 500],
      ]),
      700,
    );
    assert.deepEqual(ranked, ["brown", "green"]);
  });

  it("caps the count, so a busy scene does not match every swatch", () => {
    const ranked = rankFamilies(
      counts([
        ["red", 100],
        ["blue", 100],
        ["green", 100],
        ["gold", 100],
        ["violet", 100],
        ["teal", 100],
      ]),
      600,
    );
    assert.equal(ranked.length, MAX_FAMILIES);
  });

  it("always returns the top family, even when nothing clears the floor", () => {
    // A piece spread thinly across many families must still be findable.
    const ranked = rankFamilies(
      counts([
        ["grey", 5],
        ["blue", 3],
      ]),
      1000,
    );
    assert.deepEqual(ranked, ["grey"]);
  });

  it("returns nothing for an image with no pixels", () => {
    assert.deepEqual(rankFamilies(counts([]), 0), []);
  });
});

describe("reading the query string", () => {
  it("accepts a known family, in any case", () => {
    assert.equal(parseColourFamily("blue"), "blue");
    assert.equal(parseColourFamily("  BLUE "), "blue");
  });

  it("rejects anything else rather than passing it to the query", () => {
    assert.equal(parseColourFamily("chartreuse"), undefined);
    assert.equal(parseColourFamily(""), undefined);
    assert.equal(parseColourFamily(undefined), undefined);
  });
});
