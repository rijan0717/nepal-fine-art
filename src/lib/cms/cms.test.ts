import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { formatTags, isReservedSlug, parseTags, slugify } from "./slug";
import { excerpt, sanitiseBody } from "./sanitise";

describe("slugs", () => {
  it("turns a title into a URL segment", () => {
    assert.equal(slugify("Dawn at Phewa Lake"), "dawn-at-phewa-lake");
    assert.equal(slugify("  Spaced   Out  "), "spaced-out");
    assert.equal(slugify("Rhododendron & Pine"), "rhododendron-pine");
  });

  it("strips diacritics rather than dropping the letter", () => {
    assert.equal(slugify("Café Déjà Vu"), "cafe-deja-vu");
  });

  it("drops apostrophes rather than turning them into hyphens", () => {
    // "artist's" must not become "artist-s".
    assert.equal(slugify("The Artist's Studio"), "the-artists-studio");
    assert.equal(slugify("The Artist’s Studio"), "the-artists-studio");
  });

  it("never leaves a leading or trailing hyphen", () => {
    assert.equal(slugify("!!! Hello !!!"), "hello");
    assert.equal(slugify("---"), "");
  });

  it("returns empty for Devanagari, so the editor is asked for a slug", () => {
    // Deliberate: a percent-encoded Devanagari URL is unreadable when
    // pasted into Viber or WhatsApp, which is how this audience shares.
    assert.equal(slugify("फेवा तालमाथिको सूर्योदय"), "");
  });

  it("caps the length without ending on a hyphen", () => {
    const slug = slugify("a ".repeat(120));
    assert.ok(slug.length <= 80);
    assert.ok(!slug.endsWith("-"));
  });

  it("protects the routes the application already owns", () => {
    for (const reserved of ["admin", "cart", "checkout", "blog", "api", "ne", "en"]) {
      assert.ok(isReservedSlug(reserved), `${reserved} should be reserved`);
    }
    assert.equal(isReservedSlug("visiting-the-studio"), false);
  });

  it("reserves the Nepali spellings too", () => {
    // /ne/kalakriti is a real route; a page claiming that slug would
    // shadow the gallery.
    assert.ok(isReservedSlug("kalakriti"));
    assert.ok(isReservedSlug("pravesh"));
    assert.ok(isReservedSlug("bhuktani"));
  });
});

describe("tags", () => {
  it("splits, trims and drops blanks", () => {
    assert.deepEqual(parseTags("Pokhara, landscape , , acrylic"), [
      "Pokhara",
      "landscape",
      "acrylic",
    ]);
  });

  it("removes duplicates regardless of case, keeping the first spelling", () => {
    assert.deepEqual(parseTags("Pokhara, pokhara, POKHARA"), ["Pokhara"]);
  });

  it("collapses internal whitespace", () => {
    assert.deepEqual(parseTags("village   life"), ["village life"]);
  });

  it("round-trips through the form representation", () => {
    const tags = parseTags("Pokhara, landscape");
    assert.deepEqual(parseTags(formatTags(tags)), tags);
  });

  it("returns nothing for an empty input", () => {
    assert.deepEqual(parseTags(""), []);
    assert.deepEqual(parseTags("  ,  , "), []);
  });
});

describe("body sanitiser", () => {
  it("keeps the formatting the toolbar produces", () => {
    const html =
      '<h2>Heading</h2><p><strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s></p><ul><li>one</li></ul><blockquote>quoted</blockquote>';
    const clean = sanitiseBody(html);

    for (const fragment of ["<h2>", "<strong>", "<em>", "<u>", "<s>", "<ul>", "<blockquote>"]) {
      assert.ok(clean.includes(fragment), `${fragment} was stripped`);
    }
  });

  it("removes script tags", () => {
    const clean = sanitiseBody('<p>ok</p><script>alert(1)</script>');
    assert.ok(!clean.includes("script"));
    assert.ok(clean.includes("<p>ok</p>"));
  });

  it("removes event handler attributes", () => {
    const clean = sanitiseBody('<p onclick="alert(1)">text</p>');
    assert.ok(!clean.includes("onclick"));
    assert.ok(clean.includes("text"));
  });

  it("refuses a javascript: link", () => {
    const clean = sanitiseBody('<a href="javascript:alert(1)">click</a>');
    assert.ok(!clean.includes("javascript:"));
  });

  it("refuses a data: image, which can carry an SVG that carries script", () => {
    const clean = sanitiseBody('<img src="data:image/svg+xml;base64,AAAA">');
    assert.ok(!clean.includes("data:"));
  });

  it("refuses an inline SVG", () => {
    const clean = sanitiseBody('<svg><script>alert(1)</script></svg>');
    assert.ok(!clean.includes("svg"));
    assert.ok(!clean.includes("script"));
  });

  it("makes outbound links safe", () => {
    const clean = sanitiseBody('<a href="https://example.com">out</a>');
    // Without noopener the opened page can navigate this one.
    assert.ok(clean.includes("noopener"));
    assert.ok(clean.includes('target="_blank"'));
  });

  it("leaves an internal link alone", () => {
    const clean = sanitiseBody('<a href="/artworks">gallery</a>');
    assert.ok(!clean.includes("target="));
  });

  it("keeps the colours the toolbar sets", () => {
    const clean = sanitiseBody('<p><span style="color: #9c2b2b">red</span></p>');
    assert.ok(clean.includes("color"));
    assert.ok(clean.includes("#9c2b2b"));
  });

  it("drops a style the toolbar cannot produce", () => {
    const clean = sanitiseBody('<p style="position: fixed; top: 0">overlay</p>');
    assert.ok(!clean.includes("position"));
  });

  it("cleans Word's leftovers", () => {
    const word =
      '<p class="MsoNormal" style="mso-margin-top-alt:auto"><o:p></o:p>Real text</p>';
    const clean = sanitiseBody(word);
    assert.ok(!clean.includes("mso-"));
    assert.ok(!clean.includes("o:p"));
    assert.ok(!clean.includes("MsoNormal"));
    assert.ok(clean.includes("Real text"));
  });

  it("normalises the Word-era tags onto the modern ones", () => {
    const clean = sanitiseBody("<b>bold</b><i>italic</i><strike>gone</strike>");
    assert.ok(clean.includes("<strong>"));
    assert.ok(clean.includes("<em>"));
    assert.ok(clean.includes("<s>"));
    assert.ok(!clean.includes("<strike>"));
  });

  it("drops empty paragraphs left by a paste", () => {
    const clean = sanitiseBody("<p>kept</p><p>   </p><p></p>");
    assert.equal(clean.match(/<p>/g)?.length, 1);
  });
});

describe("excerpt", () => {
  it("strips markup", () => {
    assert.equal(excerpt("<p><strong>Hello</strong> there</p>"), "Hello there");
  });

  it("cuts at a word boundary and marks the cut", () => {
    const long = `<p>${"word ".repeat(100)}</p>`;
    const short = excerpt(long, 50);
    assert.ok(short.length <= 52);
    assert.ok(short.endsWith("…"));
    assert.ok(!short.includes("wor…"));
  });

  it("leaves a short body whole and unmarked", () => {
    assert.equal(excerpt("<p>Short.</p>"), "Short.");
  });
});
