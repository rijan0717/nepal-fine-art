import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  computeCenteredAspectCrop,
  computePixelCrop,
  resolveArtworkAspectRatio,
} from "./crop";

describe("media crop and artwork orientation", () => {
  it("clamps normalized crop bounds safely inside image pixels", () => {
    const px = computePixelCrop(1000, 800, {
      x: 0.25,
      y: 0.1,
      width: 0.5,
      height: 0.5,
    });
    assert.deepEqual(px, { left: 250, top: 80, width: 500, height: 400 });

    const overflow = computePixelCrop(1000, 800, {
      x: 0.8,
      y: 0.8,
      width: 0.9,
      height: 0.9,
    });
    assert.ok(overflow.left + overflow.width <= 1000);
    assert.ok(overflow.top + overflow.height <= 800);
    assert.ok(overflow.width > 0 && overflow.height > 0);
  });

  it("computes centered portrait and landscape aspect crops", () => {
    const portraitOnSquare = computeCenteredAspectCrop(1000, 1000, 4 / 5);
    assert.equal(portraitOnSquare.height, 1);
    assert.equal(portraitOnSquare.width, 0.8);
    assert.equal(portraitOnSquare.x, 0.1);

    const landscapeOnSquare = computeCenteredAspectCrop(1000, 1000, 4 / 3);
    assert.equal(landscapeOnSquare.width, 1);
    assert.equal(landscapeOnSquare.height, 0.75);
    assert.equal(landscapeOnSquare.y, 0.125);
  });

  it("resolves consistent aspect ratio for explicit and auto orientations", () => {
    assert.equal(resolveArtworkAspectRatio("PORTRAIT"), "4 / 5");
    assert.equal(resolveArtworkAspectRatio("LANDSCAPE"), "4 / 3");
    assert.equal(resolveArtworkAspectRatio("SQUARE"), "1 / 1");
    assert.equal(
      resolveArtworkAspectRatio("AUTO", { width: 780, height: 1000 }),
      "780 / 1000",
    );
    assert.equal(
      resolveArtworkAspectRatio("AUTO", null, { widthCm: 90, heightCm: 60 }),
      "90 / 60",
    );
  });
});
