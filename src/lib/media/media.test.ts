import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  ACCEPTED_TYPES,
  MAX_EDGE,
  MAX_UPLOAD_BYTES,
  THUMB_EDGE,
} from "./constants";

/**
 * The resolution cap is a security control, not a performance tweak.
 *
 * `protected-image.tsx` can only ever deter copying; what stops a copied
 * file being printed and sold is that the file is too small to print. These
 * tests exist so that raising the cap is a deliberate act with a failing
 * test to justify, rather than a quiet one-character change.
 */
describe("media limits", () => {
  it("caps the longest edge below print quality", () => {
    // 1600px at 300dpi is about 13cm. The smallest listed work is 30cm.
    const printedCm = (MAX_EDGE / 300) * 2.54;
    assert.ok(
      printedCm < 20,
      `${MAX_EDGE}px prints at ${printedCm.toFixed(1)}cm, which is large enough to be worth stealing`,
    );
  });

  it("keeps the thumbnail meaningfully smaller than the full rendition", () => {
    assert.ok(THUMB_EDGE < MAX_EDGE / 2);
  });

  it("accepts a plausible photograph size", () => {
    // A 24-megapixel TIFF off a DSLR is a normal thing for a gallery to send.
    assert.ok(MAX_UPLOAD_BYTES >= 20 * 1024 * 1024);
  });

  it("does not accept HEIC, which sharp cannot decode here", () => {
    // Listed explicitly: silently accepting it would fail at decode time
    // with a confusing message rather than at the picker.
    assert.ok(!(ACCEPTED_TYPES as readonly string[]).includes("image/heic"));
    assert.ok(!(ACCEPTED_TYPES as readonly string[]).includes("image/heif"));
  });

  it("accepts the formats a photographer actually sends", () => {
    for (const type of ["image/jpeg", "image/png", "image/tiff"]) {
      assert.ok(
        (ACCEPTED_TYPES as readonly string[]).includes(type),
        `${type} should be accepted`,
      );
    }
  });

  it("does not accept SVG", () => {
    // An SVG is a script container. It has no business in an upload field
    // that writes into a public directory.
    assert.ok(!(ACCEPTED_TYPES as readonly string[]).includes("image/svg+xml"));
  });
});
