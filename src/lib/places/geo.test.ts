import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { NEPAL_BOUNDS, project } from "./geo";

/**
 * The projection.
 *
 * Pure arithmetic, and the one part of the map that can be wrong in a way
 * nobody notices: a pin in roughly the right place looks right. These lock
 * down the corners and the inversion, because a map with north at the
 * bottom still looks like a map.
 */

describe("projecting a coordinate into the frame", () => {
  it("puts the south-west corner at the bottom left", () => {
    const point = project(NEPAL_BOUNDS.west, NEPAL_BOUNDS.south);
    assert.deepEqual(point, { x: 0, y: 100 });
  });

  it("puts the north-east corner at the top right", () => {
    const point = project(NEPAL_BOUNDS.east, NEPAL_BOUNDS.north);
    assert.deepEqual(point, { x: 100, y: 0 });
  });

  it("inverts latitude, because CSS top grows downward", () => {
    const north = project(84, 30);
    const south = project(84, 27);
    assert.ok(north && south);
    // Further north must be HIGHER on the page, i.e. a smaller `top`.
    assert.ok(north.y < south.y);
  });

  it("places a real place where it belongs", () => {
    // Phewa Lake, Pokhara: west of centre, in the middle band.
    const phewa = project(83.9456, 28.2096);
    assert.ok(phewa);
    assert.ok(phewa.x > 40 && phewa.x < 55, `x was ${phewa.x}`);
    assert.ok(phewa.y > 35 && phewa.y < 60, `y was ${phewa.y}`);

    // Kathmandu is east of Pokhara, which is the whole point of plotting
    // real coordinates rather than arranging pins by hand.
    const kathmandu = project(85.3077, 27.7045);
    assert.ok(kathmandu);
    assert.ok(kathmandu.x > phewa.x);
  });

  it("clamps a coordinate outside Nepal rather than drawing it off-frame", () => {
    const point = project(120, 60);
    assert.deepEqual(point, { x: 100, y: 0 });
  });

  it("returns null for a place with no coordinates", () => {
    // A real case: a place can be created in the admin before anyone has
    // looked up where it is. The map lists it instead of plotting it.
    assert.equal(project(null, null), null);
    assert.equal(project(85, null), null);
    assert.equal(project(Number.NaN, 27), null);
  });
});
