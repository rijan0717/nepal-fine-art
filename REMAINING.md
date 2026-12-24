# Remaining

Work agreed on 08/12/2026 and not yet built. Companion to `PROGRESS.md`,
which tracks the project as a whole; this file is the short list we are
actively working through, so it can be deleted when it empties.

Estimates are working days for one developer, and they assume the
conventions in `CONTRIBUTING.md` are met — types, lint, build, both
languages, both widths, keyboard. They are not "time to first render".

---

## Done on 08/12/2026

Branch `feat/conversion-and-cart-merge`, two commits, pushed.

- **Cart merge on sign-in.** The account carries a cart; signing in
  unions it with the browser's rather than replacing either.
- **Auth modal.** "Create an account" / "Sign in" open the real forms
  over the page, so a half-written review survives signing up.
- **Sold rosette**, on cards and on the detail page.
- **Discount badge**, with the percentage derived from two prices and
  never stored.
- **Badge CRUD** at `/admin/badges`, chosen on the artwork form, shown
  on cards and the detail page.

Three defects were found and fixed along the way, all pre-existing:

1. `peekSessionUser` stops at the 15-minute access token, so anything
   using it treated a signed-in visitor as a guest. The review form was
   telling signed-in customers to create an account and then blocking
   the submit. Cart, wishlist and reviews now use `readSessionUser`.
2. **Artwork editing never worked.** The form has no slug inputs, so
   `formData.get("slugEn")` returned null, the optional validators
   accepted `undefined` only, and every save failed silently with the
   error on a field that has nowhere to show it.
3. A Mongoose strict-mode trap: writes to newly added schema fields are
   discarded until the dev server restarts. Already in PROGRESS.md's
   known issues; it cost an hour here, so it is worth reading first.

---

## Done on 09/12/2026

Branches `feat/gallery-size-and-scale` (4 commits), `feat/audio-narration`
(1) and `feat/browse-by-colour` (1), each stacked on the one before.

- **Size filter control.** The row of pills that exposes the `?size=`
  filter the catalogue has always applied. Thresholds now live in one
  `SIZE_BANDS` list that both `deriveSizeBand` and the UI read, so the
  labels cannot drift from the centimetre ranges. `parseSizeBand`
  normalises the query value, so `?size=SMALL` and `?size=small` agree
  and an unrecognised value shows the whole gallery rather than nothing.
- **2D scale visualiser.** A "size on your wall" drawing on the artwork
  page, with a person, a door or a sofa as the switchable reference. The
  whole scene is one SVG whose viewBox is measured in centimetres, so the
  work and the reference cannot stop sharing a scale at narrow widths —
  the browser scales one coordinate system uniformly, and at 390 px both
  measure 1.717 px/cm. The work hangs with its centre 145 cm above the
  floor, which is where a gallery would hang it. Shown only where the
  record carries both measurements.

One defect was found and fixed along the way, pre-existing:

1. **The filter rows were discarding each other's parameters.** Category
   and theme each rebuilt only the other's by hand, so every click threw
   away `q`, `sort`, `availability` and `place`. A shared `queryWith`
   helper now carries everything through and drops only `page`. The three
   rows also render through one `FilterRow`, so their markup and keyboard
   behaviour cannot diverge.

- **Audio narration.** A track per language on the artwork page, as a
  native `<audio controls>` — no "use client", no transport of our own, so
  it is keyboard operable and announced correctly for free. It does not
  autoplay and `preload="none"`, because a narration is megabytes most
  visitors never play and much of this audience is on metered data. The
  reader's own language first, falling back to the other track **labelled**
  and carrying `lang`, since audio gives no warning of its language until
  it is playing. Admin upload and removal per language, stored through the
  storage adapter and audited; the format list is narrow because files are
  served exactly as uploaded, with no transcoding step.

- **Browse by colour.** Twelve named families, not dominant colours — an
  exact triplet gives a hundred near-identical browns and nobody browses
  that. Every pixel of a 64px copy is sorted into a family; families
  covering less than 8% are dropped so stray pixels cannot put a landscape
  in the pink filter, and the count is capped at 4 so a busy festival scene
  does not match every swatch, which would be the same as matching none.
  The top family always survives, so a photographed piece is always
  findable. Extracted at upload, kept in step with the first photograph on
  reorder and removal, and backfilled by `npm run db:palette` (idempotent,
  with `--dry` and `--force`). The swatch row lists only the families the
  catalogue actually holds, because a chip leading to "nothing here" is a
  dead end. Covered by tests — which caught raw canvas being filed as
  orange.

None of the new Nepali copy — band names, visualiser, narration, colour
names — has been **reviewed by a Nepali speaker** — `भव्य` for Statement especially. They sit under the
§6.4 gate with the rest of the Nepali copy.

---

## Done on 17/12/2026

Branch `feat/cod-checkout-admin-keys-loading`, eleven commits, not pushed.

Quality rather than features: §16 of the proposal is now complete apart
from the one gate a machine cannot hold.

- **The sold ribbon** finished — turned inside its own square box, so the
  figure's crop can no longer shear its point at any card width. Both
  badges stopped taking clicks; a quarter of each sold card had stopped
  opening the piece it was describing.
- **`PROGRESS.md` caught up** — ten days and ninety commits behind, and
  wrong in both directions. It listed four shipped features as not done
  and one deleted feature as done.
- **Node pinned in one place** — `.nvmrc`, `engines`, `engine-strict`,
  and CI reading the same file. This is what caused the native-module
  ABI mismatch, and it bit again on 17/12: `better-sqlite3` had been
  built by Node 26 on the Windows side and the build died on it.
- **Integration tests for the order action** — twelve, against a real
  MongoDB. They found a defect in all three honeypots: the schema
  rejected a filled one before the honeypot branch could run, so a bot
  was told which hidden field caught it.
- **axe and Lighthouse in CI** — 28 pages in both languages, 0
  violations; budgets on four routes, median of three runs. Writing
  them found three real faults: a `role="region"` on a `<dd>` that broke
  the FAQ's definition list, a notification dot whose "1" was the
  WhatsApp button's visible text, and the checkout below.
- **The message catalogues checked against each other** — key parity,
  ICU placeholder parity, empty strings. 420 keys, 0 problems.
- **A 404 page of our own**, bilingual, inside the site chrome. There
  was none. An unknown URL still answers 200 and now we know exactly
  why: streaming commits the status before `notFound()` runs. Next
  injects `noindex`, so it is a Low, not the High it was filed as.
- **The checkout stopped jumping** — it told a buyer with a full cart
  that it was empty, then grew by the height of the form and moved the
  footer 870px. Score 61 → 98.

---

## Done on 24/12/2026

A security pass before hosting. Four real defects, all pre-existing, all
fixed; the rest of the review found the application in good order.

- **Stored XSS through the JSON-LD blocks.** `JSON.stringify` escapes
  nothing an HTML parser reads, so a `</script>` in an artwork's story,
  a glossary entry or a place description closed the block and everything
  after it was markup — and the CSP carries `'unsafe-inline'` precisely
  so these blocks can render, so it would have run. The path starts at an
  anonymous form: anyone may submit a Nepali translation suggestion, and a
  TRANSLATOR accepting one writes it straight into `storyNe`. `jsonLdScript`
  now escapes `<`, `>`, `&`, U+2028 and U+2029 as JSON unicode escapes,
  which leaves the parsed value byte-identical for a crawler. Five render
  sites, five tests.
- **Open redirect in Google sign-in.** `?next=` accepted anything starting
  with one slash and not two. The URL parser treats a backslash as a
  slash, so `/\evil.example` passed and resolved to `https://evil.example`.
  It now takes a key from the same allowlist the email sign-in has always
  used, which is locale-correct as a bonus. Nothing in the UI ever passed
  `next` here, so the parameter was attacker surface only.
- **Sign-in and registration were not rate limited.** `RULES.login` was
  written when the limiter was and never called, so password guessing
  against `loginAction` was unbounded. Now limited per IP *and* per email
  address — the per-address rule is the one that matters, since a password
  list spread over a botnet never trips a per-IP counter. Registration is
  limited too. Both allowances are loose on the IP side on purpose: much of
  this audience shares a carrier NAT.
- **Anyone could reserve the whole catalogue.** `beginCheckoutAction` is a
  server action with no session and no limit, and it takes originals off
  the market for fifteen minutes. A loop with invented cart ids would have
  shown every piece as RESERVED indefinitely. What is now counted is each
  NEW original an address holds, not each call — counting calls would not
  have helped, since one call holds twenty pieces.

Also: `npm audit fix` for the `domutils` advisories, which reach the app
through `sanitize-html`'s parser. Typecheck, lint, 218 unit tests, 12
integration tests and a production build all pass.

Two things noted and NOT changed:

1. `prisma` pulls vulnerable `effect` and `mysql2`. Both are CLI-only —
   nothing at runtime touches MySQL — and the fix is `prisma@8`, a major
   upgrade that is not a thing to do the night before hosting.
2. The per-address sign-in limit means someone who knows an email can keep
   that account locked out for fifteen minutes at a time. That is the
   accepted trade for stopping credential stuffing, and it is worth
   revisiting if it is ever used against the gallery.

---

## Still to build

### 1. Scrollytelling exhibition — 3 days
A curated narrative page that moves through a sequence of works as the
reader scrolls. The motion vocabulary in `components/animations` already
covers the mechanics. The real cost is editorial: it needs a way for the
gallery to compose one — an ordered list of works with text between them
— or it is a page only a developer can change.

### 2. Deep-zoom viewer — 4 days
Decided 08/12/2026: **tiles capped at 3000px and watermarked**, with
`MAX_EDGE` left at 1400 for everything else and the master untouched
outside the web root. A reassembled 3000px copy is about 25cm at 300dpi,
which is poor for a 90cm canvas and fine on any screen.

Three parts, and the first is most of the work:
- a tile pyramid built at upload time, written through the storage
  adapter;
- the viewer itself, pinch and wheel, keyboard operable;
- the admin path for regenerating tiles on existing pieces.

Worth doing **after** the object-storage adapter in PROGRESS.md, not
before: a pyramid multiplies the file count per artwork, and local disk
will not survive a deploy.

---

## Not in scope, deliberately

- **Bikram Sambat festival calendar** — dropped from this round on
  08/12/2026.
- **Glossary list staggering** — the list filters as you type, and
  re-animating on every keystroke is worse than not animating.

---

## Before any of it ships

Carried from PROGRESS.md because it gates the lot:

- Nepali copy has never been reviewed by a Nepali speaker (§6.4 makes
  that a mandatory gate).
- ~~`PROGRESS.md` is behind~~ — caught up on 17/12/2026. It now carries
  the storefront rebuild, the media library, the animation system, the
  admin work, everything in this file, and the two decisions that
  removed features: cash on delivery only, and the scale visualiser.
- ~~CI pins Node 22 while the dev server runs Node 26~~ — closed on
  17/12/2026. `.nvmrc` says 22, `engines` enforces `>=22.12 <23` with
  `engine-strict=true`, and CI reads `.nvmrc` rather than a number of
  its own. Install and run in the same place: `node_modules` carries
  native binaries for whichever platform installed them, which is what
  produced the ABI mismatch earlier in the week.
