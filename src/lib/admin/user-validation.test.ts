import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { parseCreateUserFormData } from "./user-validation";

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("admin user creation validation", () => {
  it("normalises name and email and defaults role to CUSTOMER", () => {
    const parsed = parseCreateUserFormData(
      form({
        name: "  Aarav Sharma  ",
        email: "  Aarav.Sharma@Example.com ",
        password: "StrongPassword123!",
      }),
    );

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.name, "Aarav Sharma");
      assert.equal(parsed.data.email, "aarav.sharma@example.com");
      assert.equal(parsed.data.role, "CUSTOMER");
    }
  });

  it("assigns ADMIN when makeAdmin is checked", () => {
    const parsed = parseCreateUserFormData(
      form({
        name: "Gallery Admin",
        email: "staff@example.com",
        password: "Password@123",
        role: "CUSTOMER",
        makeAdmin: "on",
      }),
    );

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.role, "ADMIN");
    }
  });

  it("accepts explicit staff roles when makeAdmin is unset", () => {
    const parsed = parseCreateUserFormData(
      form({
        name: "Editorial Lead",
        email: "editor@example.com",
        password: "Password@123",
        role: "EDITOR",
      }),
    );

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.role, "EDITOR");
    }
  });

  it("rejects empty name, invalid email, short password, and unknown role", () => {
    const parsed = parseCreateUserFormData(
      form({
        name: "   ",
        email: "not-an-email",
        password: "short",
        role: "SUPERUSER",
      }),
    );

    assert.equal(parsed.success, false);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      assert.ok(fields.name?.length);
      assert.ok(fields.email?.length);
      assert.ok(fields.password?.length);
      assert.ok(fields.role?.length);
    }
  });
});
