import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  actionFilterFor,
  describeAction,
  describeValue,
  diffChanges,
  entityHref,
  entityPhrase,
  entityTypeLabel,
  fieldLabel,
  formatNpr,
  statusWord,
} from "./audit-describe";

describe("activity log: actions become sentences", () => {
  it("reads an order status change as a move to a named status", () => {
    const m = describeAction("order.processing", "Order", { status: "PROCESSING" });
    assert.equal(m.kind, "status");
    assert.equal(m.phrase, "moved {entity} to “Processing”");
  });

  it("marks a cancellation as bad and a delivery as good", () => {
    assert.equal(describeAction("order.cancelled", "Order").tone, "bad");
    assert.equal(describeAction("order.delivered", "Order").tone, "good");
  });

  it("keeps the bin separate from a status change", () => {
    assert.equal(describeAction("order.trash", "Order").kind, "deleted");
    assert.equal(describeAction("order.restore", "Order").kind, "restored");
  });

  it("reads a role change as about users, not editing", () => {
    const m = describeAction("user.role.change", "User");
    assert.equal(m.kind, "users");
    assert.equal(m.phrase, "changed the role of {entity}");
  });

  it("explains a bulk action in the past tense", () => {
    const m = describeAction("artwork.bulk.mark-sold", "Artwork");
    assert.equal(m.phrase, "marked as sold {entity} as part of a bulk action");
    assert.equal(m.kind, "status");
  });

  it("recognises the three translation shapes", () => {
    assert.equal(describeAction("artwork.translate", "Artwork").kind, "translation");
    assert.equal(describeAction("theme.translation.review", "theme").tone, "good");
    assert.match(
      describeAction("place.translation.suggestion.accept", "place").phrase,
      /suggested translation/,
    );
  });

  it("never refuses an action it has not seen", () => {
    const m = describeAction("widget.frobnicate", "Widget");
    assert.equal(m.phrase, "frobnicate {entity}");
    assert.equal(m.kind, "edited");
  });

  it("still handles a generic verb on a new entity", () => {
    assert.equal(describeAction("glossary.delete", "GlossaryTerm").kind, "deleted");
  });
});

describe("activity log: names and nouns", () => {
  it("quotes a title but not an order number", () => {
    assert.equal(
      entityPhrase("Artwork", "6b10038f29eaf49265d38526", "Morning in Mustang"),
      "the artwork “Morning in Mustang”",
    );
    assert.equal(entityPhrase("Order", "6b10038f29eaf49265d38526", "NFA-1042"), "order NFA-1042");
    assert.equal(entityPhrase("User", "6b10038f29eaf49265d38526", "Sita Rai"), "Sita Rai");
  });

  it("falls back to the noun and a short reference, never a bare hex id", () => {
    assert.equal(
      entityPhrase("Artwork", "6b10038f29eaf49265d38526", undefined),
      "an artwork (#d38526)",
    );
    assert.equal(entityPhrase("Setting", "email", undefined), "email");
    assert.equal(entityPhrase("Artist", "roster", undefined), "the artist list");
  });

  it("treats the translation module's lower-case kinds as the same type", () => {
    assert.equal(entityTypeLabel("artwork"), "Artworks");
    assert.equal(entityTypeLabel("Artwork"), "Artworks");
    assert.equal(entityTypeLabel("CommissionWork"), "Commissions");
    assert.equal(entityTypeLabel("Inquiry"), "Enquiries");
  });

  it("links a record to its admin screen", () => {
    assert.equal(
      entityHref("Order", "6b10038f29eaf49265d38526"),
      "/admin/orders/6b10038f29eaf49265d38526",
    );
    assert.equal(entityHref("Category", "6b10038f29eaf49265d38526"), "/admin/catalogue");
    assert.equal(entityHref("Setting", "site"), "/admin/site");
    assert.equal(entityHref("Setting", "email"), "/admin/integrations");
    assert.equal(entityHref("Mystery", "x"), null);
  });
});

describe("activity log: fields and values", () => {
  it("labels the columns the way the forms do", () => {
    assert.equal(fieldLabel("compareAtNpr"), "Was-price (shown struck through)");
    assert.equal(fieldLabel("titleNe"), "Title (Nepali)");
    assert.equal(fieldLabel("storyEn"), "Story (English)");
    assert.equal(fieldLabel("someNewThing"), "Some new thing");
  });

  it("formats rupees with Nepali grouping", () => {
    assert.equal(formatNpr(125000), "NPR 1,25,000");
    assert.equal(formatNpr(999), "NPR 999");
    assert.equal(formatNpr(1500), "NPR 1,500");
  });

  it("turns codes into words", () => {
    assert.equal(statusWord("PAYMENT_CONFIRMED"), "Payment confirmed");
    assert.equal(statusWord("SOMETHING_NEW"), "Something new");
    assert.equal(describeValue("role", "EDITOR"), "Editor");
  });

  it("answers whether, not when, for the flag dates", () => {
    assert.equal(describeValue("deletedAt", "2026-12-14T09:41:40.580Z"), "Yes");
    assert.equal(describeValue("deletedAt", null), "No");
    assert.equal(describeValue("publishedAt", new Date()), "Yes");
  });

  it("formats other dates as DD/MM/YYYY", () => {
    const text = describeValue("deadline", new Date(2026, 11, 14, 9, 41));
    assert.equal(text, "14/12/2026, 09:41");
  });

  it("looks names up for ids and falls back to a short reference", () => {
    const names = (id: string) => (id === "6b10038f29eaf49265d38526" ? "Landscapes" : undefined);
    assert.equal(describeValue("category", "6b10038f29eaf49265d38526", names), "Landscapes");
    assert.equal(describeValue("place", "aaaaaaaaaaaaaaaaaaaaaaaa"), "#aaaaaa");
  });

  it("lists short arrays and counts long ones", () => {
    assert.equal(describeValue("themes", []), "none");
    assert.equal(describeValue("tags", ["a", "b"]), "a, b");
    assert.equal(describeValue("images", [{ url: 1 }, { url: 2 }]), "2 items");
  });

  it("clips long text", () => {
    const text = describeValue("storyEn", "x".repeat(500));
    assert.equal(text.length, 141);
    assert.ok(text.endsWith("…"));
  });
});

describe("activity log: what counts as a change", () => {
  it("drops timestamps, ids and derived columns", () => {
    const changes = diffChanges(
      { _id: "1", updatedAt: "a", palette: ["#fff"], priceNpr: 100 },
      { _id: "1", updatedAt: "b", palette: ["#000"], priceNpr: 200 },
    );
    assert.deepEqual(
      changes.map((c) => c.field),
      ["priceNpr"],
    );
    assert.equal(changes[0].before, "NPR 100");
    assert.equal(changes[0].after, "NPR 200");
  });

  it("ignores a field that was absent and is now at its resting value", () => {
    const changes = diffChanges(
      { titleEn: "Old" },
      { titleEn: "Old", badges: [], featured: false, featuredPosition: 0, compareAtNpr: null },
    );
    assert.equal(changes.length, 0);
  });

  it("keeps a field that was absent and now has a real value", () => {
    const changes = diffChanges({}, { featured: true });
    assert.equal(changes.length, 1);
    assert.equal(changes[0].label, "Featured on the home page");
    assert.equal(changes[0].after, "Yes");
  });

  it("treats a Date and its ISO string as the same value", () => {
    const when = new Date("2026-12-14T09:41:40.580Z");
    assert.equal(diffChanges({ deadline: when }, { deadline: when.toISOString() }).length, 0);
  });

  it("shows a creation as its fields being set", () => {
    const changes = diffChanges(undefined, { name: "Sita", email: "s@example.com", role: "EDITOR" });
    assert.deepEqual(
      changes.map((c) => `${c.label}: ${c.before} → ${c.after}`),
      ["Email: empty → s@example.com", "Name: empty → Sita", "Role: empty → Editor"],
    );
  });
});

describe("activity log: the filter agrees with the sentences", () => {
  it("builds a query that includes the status transitions and excludes the bin", () => {
    const q = actionFilterFor("status");
    const text = JSON.stringify(q);
    assert.match(text, /certificate\.revoke/);
    assert.match(text, /\^order/);
    assert.match(text, /trash/); // in the negative lookahead
  });

  it("puts every exact code into exactly one kind", () => {
    const codes = [
      "artwork.create",
      "artwork.image.remove",
      "user.role.change",
      "settings.update",
      "order.trash",
      "artist.reorder",
    ];
    for (const code of codes) {
      const kind = describeAction(code, "x").kind;
      const q = JSON.stringify(actionFilterFor(kind));
      assert.ok(q.includes(code) || new RegExp(`\\\\.(${code.split(".").pop()})`).test(q), code);
    }
  });
});
