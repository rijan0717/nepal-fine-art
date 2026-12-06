import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { escapeSearchRegex, scoreSearchMatch } from "./search-rank";

describe("strong search ranking", () => {
  it("escapes regex metacharacters safely", () => {
    assert.equal(escapeSearchRegex("a(b)+c.*"), "a\\(b\\)\\+c\\.\\*");
  });

  it("ranks prefix matches above word-start and substring matches for 1 letter", () => {
    const prefix = scoreSearchMatch("p", ["Patan Durbar Dusk", "Oil"]);
    const wordStart = scoreSearchMatch("p", ["Morning at Phewa Lake", "Oil"]);
    const substring = scoreSearchMatch("p", ["Stupa Light", "Oil"]);
    const noMatch = scoreSearchMatch("p", ["Himalaya Dawn", "Charcoal"]);

    assert.ok(prefix > wordStart);
    assert.ok(wordStart > substring);
    assert.ok(substring > 0);
    assert.equal(noMatch, 0);
  });

  it("weights primary title/name fields above secondary metadata", () => {
    const titleHit = scoreSearchMatch("h", ["Himalayan Mist", "Watercolour"]);
    const mediumHit = scoreSearchMatch("h", ["Dawn Glow", "Handmade paper"]);

    assert.ok(titleHit > mediumHit);
  });
});
