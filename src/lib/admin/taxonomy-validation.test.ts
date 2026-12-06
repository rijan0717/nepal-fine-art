import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  categorySchema,
  placeSchema,
  resolveBaseSlug,
  themeSchema,
} from "./taxonomy-validation";

describe("admin catalogue taxonomy validation", () => {
  it("validates category input with defaults", () => {
    const parsed = categorySchema.safeParse({
      nameEn: "  Woodblock Prints  ",
      nameNe: "",
      position: "",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.nameEn, "Woodblock Prints");
      assert.equal(parsed.data.nameNe, undefined);
      assert.equal(parsed.data.position, 0);
    }
  });

  it("validates theme input and bounds position", () => {
    const parsed = themeSchema.safeParse({
      nameEn: "Monsoon & Mist",
      nameNe: "मनसुन र कुहिरो",
      position: "12",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.nameEn, "Monsoon & Mist");
      assert.equal(parsed.data.position, 12);
    }
  });

  it("validates place input with province and district", () => {
    const parsed = placeSchema.safeParse({
      nameEn: "Bhaktapur Pottery Square",
      province: "Bagmati",
      district: "Bhaktapur",
      descriptionEn: "Terracotta courtyard kilns and morning light.",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.province, "Bagmati");
      assert.equal(parsed.data.district, "Bhaktapur");
    }
  });

  it("rejects blank English names", () => {
    assert.equal(categorySchema.safeParse({ nameEn: "   " }).success, false);
    assert.equal(placeSchema.safeParse({ nameEn: "" }).success, false);
    assert.equal(themeSchema.safeParse({ nameEn: "" }).success, false);
  });

  it("resolves slugs from explicit slug, name, or fallback prefix", () => {
    assert.equal(
      resolveBaseSlug("Custom Slug!", "Ignored Name", "category"),
      "custom-slug",
    );
    assert.equal(
      resolveBaseSlug(undefined, "Phewa Lake & Reflections", "place"),
      "phewa-lake-reflections",
    );
    assert.equal(resolveBaseSlug(undefined, "हिमाल", "theme"), "theme");
  });
});
