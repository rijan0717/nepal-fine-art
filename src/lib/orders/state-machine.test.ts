import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  canTransition,
  IllegalTransitionError,
  NOTIFIES_CUSTOMER,
  STATUS_LABEL,
  TERMINAL,
  TRANSITIONS,
} from "./state-machine";
import { ORDER_STATUSES } from "@/lib/db/models/commerce";

/**
 * The state machine is stated as data precisely so it can be checked
 * exhaustively rather than sampled. These tests walk every status rather than
 * asserting a handful of interesting ones, because the failures that matter
 * here — despatching an unpaid order, refunding twice — are exactly the ones
 * a spot check misses.
 */
describe("order state machine", () => {
  it("covers every status in the schema", () => {
    for (const status of ORDER_STATUSES) {
      assert.ok(
        status in TRANSITIONS,
        `${status} is a valid order status but has no transition rule`,
      );
      assert.ok(status in STATUS_LABEL, `${status} has no label`);
      assert.ok(status in NOTIFIES_CUSTOMER, `${status} has no notify rule`);
    }
  });

  it("never names a destination that is not a real status", () => {
    for (const [from, targets] of Object.entries(TRANSITIONS)) {
      for (const to of targets) {
        assert.ok(
          (ORDER_STATUSES as readonly string[]).includes(to),
          `${from} -> ${to} names a status that does not exist`,
        );
      }
    }
  });

  it("lets nothing leave a terminal status", () => {
    for (const status of TERMINAL) {
      assert.equal(
        TRANSITIONS[status].length,
        0,
        `${status} is terminal but has outgoing transitions`,
      );
    }
  });

  it("refuses the transitions that would cost money", () => {
    // An unpaid order must not ship.
    assert.equal(canTransition("PLACED", "SHIPPED"), false);
    assert.equal(canTransition("PLACED", "DELIVERED"), false);
    // A refund must not be repeatable.
    assert.equal(canTransition("REFUNDED", "REFUNDED"), false);
    assert.equal(canTransition("REFUNDED", "PROCESSING"), false);
    // A completed sale must not be cancelled out from under the buyer.
    assert.equal(canTransition("DELIVERED", "CANCELLED"), false);
    assert.equal(canTransition("SHIPPED", "CANCELLED"), false);
  });

  it("allows the ordinary path end to end", () => {
    const path = [
      "PLACED",
      "PAYMENT_CONFIRMED",
      "PROCESSING",
      "PACKED",
      "SHIPPED",
      "DELIVERED",
    ] as const;

    for (let i = 0; i < path.length - 1; i += 1) {
      assert.ok(
        canTransition(path[i], path[i + 1]),
        `${path[i]} -> ${path[i + 1]} should be allowed`,
      );
    }
  });

  it("allows a return only after delivery or despatch", () => {
    assert.ok(canTransition("SHIPPED", "RETURN_REQUESTED"));
    assert.ok(canTransition("DELIVERED", "RETURN_REQUESTED"));
    assert.ok(canTransition("RETURN_REQUESTED", "RETURNED"));
    assert.ok(canTransition("RETURNED", "REFUNDED"));
    assert.equal(canTransition("PLACED", "RETURN_REQUESTED"), false);
  });

  it("never transitions to itself", () => {
    for (const status of ORDER_STATUSES) {
      assert.equal(
        canTransition(status, status),
        false,
        `${status} should not transition to itself`,
      );
    }
  });

  it("explains an illegal move in the error", () => {
    const error = new IllegalTransitionError("PLACED", "SHIPPED");
    assert.match(error.message, /PLACED/);
    assert.match(error.message, /SHIPPED/);
    // The message lists what IS allowed, so an administrator is not left
    // guessing what to press instead.
    assert.match(error.message, /PAYMENT_CONFIRMED/);
  });

  it("says a terminal status is final rather than listing nothing", () => {
    const error = new IllegalTransitionError("REFUNDED", "PROCESSING");
    assert.match(error.message, /this status is final/);
  });
});
