import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { renderEmail } from "./templates";
import { EMAIL_TEMPLATES } from "@/lib/db/models/email";

/**
 * Templates are checked in both languages for every message, because the
 * failure these guard against is not a crash — it is a Nepali buyer getting
 * an English email, or an order number missing from the one message that
 * carries it.
 */

const SAMPLES = {
  ORDER_PLACED: {
    orderNo: "NFA-2612-ABC349",
    name: "Sita Gurung",
    totalNpr: 185_000,
    items: ["Sunrise over Phewa Lake"],
    paymentMethod: "CASH_ON_DELIVERY" as const,
    trackingToken: "tok_abc123",
  },
  ORDER_STATUS: {
    orderNo: "NFA-2612-ABC349",
    name: "Sita Gurung",
    status: "SHIPPED",
    courier: "Aramex",
    trackingNo: "AR123456",
  },
  PASSWORD_RESET: {
    link: "https://example.test/reset-password?token=abc",
    expiresInHours: 1,
  },
};

describe("email templates", () => {
  it("renders every template in both languages", () => {
    for (const template of EMAIL_TEMPLATES) {
      for (const locale of ["en", "ne"] as const) {
        const rendered = renderEmail(
          template,
          SAMPLES[template],
          locale,
        );
        assert.ok(rendered.subject.length > 0, `${template}/${locale} subject`);
        assert.ok(rendered.text.length > 0, `${template}/${locale} text`);
        assert.ok(rendered.html.includes("<html"), `${template}/${locale} html`);
      }
    }
  });

  it("differs between the two languages", () => {
    for (const template of EMAIL_TEMPLATES) {
      const en = renderEmail(template, SAMPLES[template], "en");
      const ne = renderEmail(template, SAMPLES[template], "ne");
      assert.notEqual(
        en.text,
        ne.text,
        `${template} renders identically in both languages`,
      );
    }
  });

  it("carries the order number in both parts of an order email", () => {
    for (const template of ["ORDER_PLACED", "ORDER_STATUS"] as const) {
      for (const locale of ["en", "ne"] as const) {
        const rendered = renderEmail(template, SAMPLES[template], locale);
        assert.match(rendered.subject, /NFA-2612-ABC349/);
        assert.match(rendered.text, /NFA-2612-ABC349/);
        assert.match(rendered.html, /NFA-2612-ABC349/);
      }
    }
  });

  it("puts the reset link in the message, not just the button", () => {
    // A text-only client must still be able to complete a reset.
    const rendered = renderEmail("PASSWORD_RESET", SAMPLES.PASSWORD_RESET, "en");
    assert.ok(rendered.text.includes(SAMPLES.PASSWORD_RESET.link));
    assert.ok(rendered.html.includes(SAMPLES.PASSWORD_RESET.link));
  });

  it("escapes a name that came from a form", () => {
    const rendered = renderEmail(
      "ORDER_PLACED",
      { ...SAMPLES.ORDER_PLACED, name: '<script>alert("x")</script>' },
      "en",
    );
    assert.ok(
      !rendered.html.includes("<script>"),
      "an unescaped name would be injected into the HTML part",
    );
    assert.ok(rendered.html.includes("&lt;script&gt;"));
  });

  it("escapes an artwork title too", () => {
    const rendered = renderEmail(
      "ORDER_PLACED",
      { ...SAMPLES.ORDER_PLACED, items: ["Rhododendron & <Pine>"] },
      "en",
    );
    assert.ok(rendered.html.includes("&amp;"));
    assert.ok(!rendered.html.includes("<Pine>"));
  });

  it("omits the courier line when there is no courier", () => {
    const withCourier = renderEmail("ORDER_STATUS", SAMPLES.ORDER_STATUS, "en");
    const without = renderEmail(
      "ORDER_STATUS",
      { ...SAMPLES.ORDER_STATUS, courier: null, trackingNo: null },
      "en",
    );
    assert.match(withCourier.text, /Aramex/);
    assert.doesNotMatch(without.text, /Courier/);
  });

  it("falls back readably on an unknown status", () => {
    const rendered = renderEmail(
      "ORDER_STATUS",
      { ...SAMPLES.ORDER_STATUS, status: "SOME_NEW_STATUS" },
      "en",
    );
    // Not "SOME_NEW_STATUS" shouted at the customer.
    assert.match(rendered.text, /some new status/);
  });
});
