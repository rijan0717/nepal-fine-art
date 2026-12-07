import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACCESS_TTL_SECONDS,
  EPHEMERAL_SESSION_HOURS,
  REMEMBER_ME_TTL_DAYS,
  computeSessionPolicy,
  parseRememberMeFlag,
} from "./session-policy";

describe("auth session remember-me policy", () => {
  it("parses HTML checkbox values accurately", () => {
    assert.equal(parseRememberMeFlag("on"), true);
    assert.equal(parseRememberMeFlag("true"), true);
    assert.equal(parseRememberMeFlag(true), true);
    assert.equal(parseRememberMeFlag(null), false);
    assert.equal(parseRememberMeFlag(undefined), false);
    assert.equal(parseRememberMeFlag("false"), false);
  });

  it("issues 30-day persistent cookies when rememberMe is true", () => {
    const now = Date.UTC(2026, 0, 1, 0, 0, 0);
    const policy = computeSessionPolicy(true, now);

    assert.equal(policy.persistent, true);
    assert.equal(policy.accessCookieMaxAge, ACCESS_TTL_SECONDS);
    assert.equal(
      policy.expiresAt.getTime(),
      now + REMEMBER_ME_TTL_DAYS * 86_400_000,
    );
    assert.equal(
      policy.refreshCookieExpires?.getTime(),
      policy.expiresAt.getTime(),
    );
  });

  it("issues browser-session cookies with 12h server cap when rememberMe is false", () => {
    const now = Date.UTC(2026, 0, 1, 0, 0, 0);
    const policy = computeSessionPolicy(false, now);

    assert.equal(policy.persistent, false);
    assert.equal(policy.accessCookieMaxAge, undefined);
    assert.equal(policy.refreshCookieExpires, undefined);
    assert.equal(
      policy.expiresAt.getTime(),
      now + EPHEMERAL_SESSION_HOURS * 3_600_000,
    );
  });
});
