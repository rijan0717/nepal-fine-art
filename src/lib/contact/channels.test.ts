import { strict as assert } from "node:assert";
import { describe, it, afterEach } from "node:test";
import { socialProfiles } from "./channels";

/**
 * Social profile URLs.
 *
 * The gallery writes these in an env file, by hand, and nobody checks the
 * footer afterwards — a handle pasted with its `@`, or a profile URL
 * pasted whole, both have to come out as a working link. The failure
 * these guard against is the quiet one: an icon that renders and goes
 * nowhere useful.
 */

const KEYS = [
  "NEXT_PUBLIC_INSTAGRAM",
  "NEXT_PUBLIC_TIKTOK",
  "NEXT_PUBLIC_FACEBOOK",
] as const;

afterEach(() => {
  for (const key of KEYS) delete process.env[key];
});

describe("reading social profiles from the environment", () => {
  it("renders nothing when nothing is configured", () => {
    assert.deepEqual(socialProfiles(), []);
  });

  it("turns a bare handle into the platform's profile URL", () => {
    process.env.NEXT_PUBLIC_INSTAGRAM = "nepalfineart";
    assert.equal(socialProfiles()[0].href, "https://instagram.com/nepalfineart");
  });

  it("drops a leading @, which is how a handle gets written down", () => {
    process.env.NEXT_PUBLIC_INSTAGRAM = "@nepalfineart";
    assert.equal(socialProfiles()[0].href, "https://instagram.com/nepalfineart");
  });

  it("keeps the @ TikTok wants in its own path", () => {
    process.env.NEXT_PUBLIC_TIKTOK = "@nepalfineart";
    assert.equal(socialProfiles()[0].href, "https://tiktok.com/@nepalfineart");
  });

  it("passes a full https URL through untouched", () => {
    process.env.NEXT_PUBLIC_FACEBOOK = "https://facebook.com/pages/nepal/123";
    assert.equal(
      socialProfiles()[0].href,
      "https://facebook.com/pages/nepal/123",
    );
  });

  it("refuses an http URL rather than linking a visitor over plain text", () => {
    process.env.NEXT_PUBLIC_FACEBOOK = "http://facebook.com/nepalfineart";
    assert.deepEqual(socialProfiles(), []);
  });

  it("ignores a variable left empty or whitespace", () => {
    process.env.NEXT_PUBLIC_INSTAGRAM = "   ";
    process.env.NEXT_PUBLIC_TIKTOK = "";
    assert.deepEqual(socialProfiles(), []);
  });

  it("returns them in a fixed order, so the footer does not reshuffle", () => {
    process.env.NEXT_PUBLIC_FACEBOOK = "nepalfineart";
    process.env.NEXT_PUBLIC_INSTAGRAM = "nepalfineart";
    process.env.NEXT_PUBLIC_TIKTOK = "nepalfineart";
    assert.deepEqual(
      socialProfiles().map((profile) => profile.platform),
      ["instagram", "tiktok", "facebook"],
    );
  });
});
