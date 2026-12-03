import sanitizeHtml from "sanitize-html";

/**
 * Cleaning editor output before it is stored.
 *
 * The body is Tiptap's HTML, and it is rendered with
 * `dangerouslySetInnerHTML`. Two reasons that has to be sanitised even
 * though only staff can reach the editor:
 *
 *   1. **Paste from Word is not HTML you would choose.** It arrives with
 *      `<o:p>`, `mso-` styles, conditional comments and font tags. Tiptap
 *      drops most of it on the way in, but what survives should not be
 *      stored.
 *
 *   2. **An editor account is a target.** "Only staff can post" is an
 *      argument for fewer attackers, not for none, and stored XSS in a CMS
 *      is the classic way one compromised account becomes every visitor's
 *      problem.
 *
 * Sanitising on the way IN rather than on the way out is deliberate: a
 * render that forgets is a vulnerability, whereas a store that forgets is
 * a bad row someone can fix.
 */

const ALLOWED_TAGS = [
  "p", "br", "hr",
  "h1", "h2", "h3", "h4",
  "strong", "b", "em", "i", "u", "s", "strike", "del",
  "ul", "ol", "li",
  "blockquote",
  "a",
  "img",
  "figure", "figcaption",
  "span", "mark",
  "code", "pre",
  "table", "thead", "tbody", "tr", "th", "td",
];

/**
 * Inline style is permitted only for the colour and alignment the toolbar
 * actually sets. A blanket `style` allowance re-opens the door —
 * `position: fixed` over the page, or a `url()` that calls home.
 */
const ALLOWED_STYLES = {
  "*": {
    color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
    "background-color": [
      /^#[0-9a-f]{3,8}$/i,
      /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i,
    ],
    "text-align": [/^(left|right|center|justify)$/],
  },
};

export function sanitiseBody(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: ALLOWED_TAGS,

    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      "*": ["style", "class"],
    },

    // http and https only. Notably NOT `javascript:`, and not `data:` —
    // a data URL can carry an SVG, and an SVG can carry script.
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,

    allowedStyles: ALLOWED_STYLES,

    // Keeps class names from leaking Word's styling into the site's CSS.
    allowedClasses: {
      "*": ["text-left", "text-center", "text-right", "text-justify"],
    },

    transformTags: {
      // Every outbound link opens safely. `noopener` is the one that
      // matters: without it the opened page can navigate this one.
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const external = /^https?:\/\//i.test(href);
        return {
          tagName,
          attribs: external
            ? { ...attribs, target: "_blank", rel: "noopener noreferrer nofollow" }
            : { ...attribs },
        };
      },
      // Tiptap emits <s>; normalise the Word-era synonyms onto it.
      strike: () => ({ tagName: "s", attribs: {} }),
      del: () => ({ tagName: "s", attribs: {} }),
      b: () => ({ tagName: "strong", attribs: {} }),
      i: () => ({ tagName: "em", attribs: {} }),
    },

    // Word pastes arrive full of empty paragraphs and spans.
    exclusiveFilter: (frame) =>
      ["p", "span", "li"].includes(frame.tag) &&
      !frame.text.trim() &&
      !frame.mediaChildren.length,
  });
}

/** A plain-text excerpt for listings and meta descriptions. */
export function excerpt(body: string, length = 180): string {
  const text = sanitizeHtml(body, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= length) return text;
  // Cut at a word boundary rather than mid-word.
  return `${text.slice(0, text.lastIndexOf(" ", length) || length).trimEnd()}…`;
}
