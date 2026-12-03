import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  MAX_ATTEMPTS,
  MAX_RETRIES,
  nextAttemptAt,
  RETRY_MINUTES,
} from "./retry";

/**
 * The retry schedule decides how long a message keeps trying before someone
 * has to notice. Worth pinning down: a schedule that gives up in five
 * minutes loses mail to a brief provider outage, and one that never gives up
 * hides a permanently broken address forever.
 */
describe("outbox retry backoff", () => {
  const now = new Date("2026-12-03T10:00:00Z");

  it("widens the gap with each failure", () => {
    const gaps = RETRY_MINUTES.map((_, i) => {
      const at = nextAttemptAt(i + 1, now);
      return at ? (at.getTime() - now.getTime()) / 60_000 : null;
    });

    assert.deepEqual(gaps, [...RETRY_MINUTES]);

    for (let i = 1; i < gaps.length; i += 1) {
      assert.ok(
        (gaps[i] ?? 0) > (gaps[i - 1] ?? 0),
        `gap ${i} is not longer than the one before it`,
      );
    }
  });

  it("still has a retry left on the last scheduled failure", () => {
    // The off-by-one that matters: five gaps means a sixth attempt is made.
    assert.notEqual(nextAttemptAt(MAX_RETRIES, now), null);
    assert.equal(MAX_ATTEMPTS, MAX_RETRIES + 1);
  });

  it("gives up once the retries are spent", () => {
    assert.equal(nextAttemptAt(MAX_ATTEMPTS, now), null);
    assert.equal(nextAttemptAt(MAX_ATTEMPTS + 1, now), null);
    assert.equal(nextAttemptAt(99, now), null);
  });

  it("keeps trying for at least a working day before abandoning", () => {
    // Long enough that an overnight provider outage does not silently lose
    // a buyer's order confirmation.
    const total = RETRY_MINUTES.reduce((sum, m) => sum + m, 0);
    assert.ok(
      total >= 8 * 60,
      `the whole schedule spans only ${total} minutes`,
    );
  });

  it("retries quickly the first time", () => {
    // A blip should not delay an order confirmation by half an hour.
    assert.ok((RETRY_MINUTES[0] ?? 99) <= 5);
  });
});
