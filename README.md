# Nepal Fine Art Gallery

Bilingual (नेपाली / English) e-commerce and cultural gallery platform for the artist **Bishnu Shree** — original paintings, sketches and fine art, presented alongside the places, festivals and traditions of Nepal.

Built against `Proposal v2.0`.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React Server Components) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 (CSS-first config) |
| Database | MongoDB + Mongoose (catalogue, orders, accounts) |
| CMS database | SQLite + Prisma (blog posts and pages only) |
| Editor | Tiptap, with server-side HTML sanitising |
| i18n | next-intl — English at `/`, Nepali at `/ne` |
| Search | Meilisearch (Devanagari + romanised Nepali, typo tolerant) |
| Media | CDN object storage + pre-generated deep-zoom tiles |
| Jobs | Durable queue for reservation expiry, email outbox, feeds |

## Getting started

**Node 22.** `.nvmrc` says so, `engines` in `package.json` enforces it
(`.npmrc` sets `engine-strict=true`), and CI reads the same `.nvmrc`
rather than a number of its own. `nvm use` picks it up.

`engines` and `engine-strict` only govern **installs**, so `dev`, `build`
and `start` each run `scripts/check-node.mjs` first. It takes
milliseconds and refuses with the two version numbers and the commands
to fix it — which beats finding out seven minutes into a build.

This is not housekeeping. `sharp` and `@node-rs/argon2` are native
modules compiled against one Node ABI, and `node_modules` holds the
binaries for the platform that installed them. Install under one
runtime and run under another — Node 26 on Windows against a tree
installed by Node 22 in WSL, say — and the app dies at the first image
upload with an ABI error that names neither cause. Install and run in
the same place, and let the pin fail loudly when they differ.

```bash
nvm use          # Node 22, per .nvmrc
npm install
npm run dev
```

Open http://localhost:3000.

### Keys the gallery enters for itself

Email delivery and Google sign-in are configured in the admin area, under
**Keys & services** (`/admin/integrations`), not in `.env.local`. Paste a
Resend key and queued mail starts being delivered; paste a Google client ID
and secret and "Continue with Google" appears on the sign-in and
create-account pages. Nothing is rendered or sent while a key is absent.

Stored keys are encrypted with AES-256-GCM before they are written, using a
key derived from `AUTH_SECRET` — so **rotating `AUTH_SECRET` means entering
them again**, and the screen reports them as unset rather than pretending
otherwise. The encryption protects a leaked database dump, not a
compromised server: anything that can read `AUTH_SECRET` can read the keys.

The environment variables below still work and are reported on that screen
as coming from the environment, which suits a platform secret store. A
value entered in the admin area takes precedence, because that is the one
the gallery can change.

### Environment

Set these in `.env.local`:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Connection string. Required — there is no default, so that a missing value fails loudly instead of writing into another project's database. For a local `mongod`: `mongodb://127.0.0.1:27017/nepal_fine_art`. |
| `AUTH_SECRET` | Signs session tokens. Minimum 16 characters — `openssl rand -base64 32`. |
| `NEXT_PUBLIC_SITE_URL` | Absolute origin for canonical URLs, sitemap and Open Graph. Also builds the Google redirect URI. |
| `GOOGLE_CLIENT_ID` | Optional fallback for the client ID entered under Keys & services. Unset in both and the "Continue with Google" button is simply not rendered. |
| `GOOGLE_CLIENT_SECRET` | Optional, as above. |
| `CRON_SECRET` | Required by `/api/cron/sweep`. Minimum 16 characters. Without it the sweep endpoint refuses every request, so reservations never expire. |
| `EMAIL_TRANSPORT` | Optional override. Only `log` is meaningful: it suppresses delivery even when a key is present, which is what a staging deployment wants. Otherwise the presence of a Resend key decides, so there is no pair of settings that can disagree. |
| `RESEND_API_KEY` | Optional fallback for the key entered under Keys & services. |
| `EMAIL_FROM` | Sender address, e.g. `Nepal Fine Art Gallery <orders@example.com>`. Also editable under Keys & services. |
| `CMS_DATABASE_URL` | SQLite file for the blog and pages CMS. Defaults to `file:./prisma/cms.db`. |
| `MEDIA_PRIVATE_DIR` | Where private uploads — commission reference photographs — are written. Must stay outside the web root. Defaults to `.private-uploads`. |
| `MEDIA_STORAGE` | `local` (default). Where processed images are written. |
| `MEDIA_WATERMARK` | Optional text drawn into the corner of every derivative. Unset means no watermark. |
| `MEDIA_PUBLIC_DIR` / `MEDIA_MASTER_DIR` | Override the derivative and master directories. Masters must stay outside the web root. |
| `NEXT_PUBLIC_GALLERY_PHONE` | Optional. Shown as a "Call" button on the commissions pages. Unset and no button is rendered. |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Optional. Digits only, with country code, e.g. `97798…`. Adds a WhatsApp button with the message pre-written. |
| `FX_NPR_PER_USD` | Optional. Fixes the USD conversion instead of fetching it. Unset, the rate comes from Nepal Rastra Bank's public API and nothing is shown if that fails. |
| `TRANSLATE_PROVIDER` | `none` (default), `nllb`, `anthropic` or `google`. Produces DRAFT translations for the admin queue; never publishes them. |
| `NLLB_ENDPOINT` | Where `scripts/nllb-server.py` is listening, e.g. `http://127.0.0.1:8088`. Free, local, no key, 200 languages. |
| `NLLB_MODEL` | Optional. Defaults to `facebook/nllb-200-distilled-600M`; use the 1.3B variant if there is a GPU. |
| `ANTHROPIC_API_KEY` | Required when `TRANSLATE_PROVIDER=anthropic`. Better on art vocabulary, because the glossary goes with the prompt. |
| `GOOGLE_TRANSLATE_API_KEY` | Required when `TRANSLATE_PROVIDER=google`. |
| `TRUSTED_PROXY_HOPS` | Optional. How many `x-forwarded-for` entries your own infrastructure appends, so rate limiting counts the right address. Leave unset behind a single reverse proxy. |

For Google sign-in, register `<NEXT_PUBLIC_SITE_URL>/api/auth/google/callback`
as an authorised redirect URI in the Google Cloud console. It must match
exactly, scheme included.

A standalone `mongod` is enough: the data model is deliberately designed not
to require multi-document transactions, which MongoDB only offers on a
replica set.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Type check |
| `npm run db:seed` | Development data |
| `npm run db:indexes` | Create the integrity indexes (idempotent) |
| `npm run db:verify` | Prove the section 10.5 guarantees hold |
| `npm run db:verify:checkout` | Prove the checkout guarantees hold (needs the app running) |
| `npm test` | Unit tests |
| `npm run test:integration` | The order action against a real MongoDB (its own database — see below) |
| `npm run audit:i18n` | The two message catalogues checked against each other |
| `npm run audit:a11y` | axe over 23 pages in both languages (needs the built app running) |
| `npm run audit:lighthouse` | Lighthouse budgets on four routes (needs the built app running) |
| `npm run cms:migrate` | Apply the CMS migrations |
| `npm run cms:studio` | Browse the CMS database |

### Tests and audits

`npm test` is the unit suite: pure logic, nothing to install, nothing to
start. The other three need something running.

`npm run test:integration` drives `placeOrder` against a real database. It
empties collections between tests and drops the database at the end, so it
refuses to run against one whose name does not contain `test`. The default
is `mongodb://127.0.0.1:27017/nepal_fine_art_test`; `TEST_MONGODB_URI`
moves it.

`npm run audit:i18n` needs nothing running. It fails on a key present in
one catalogue and not the other, on an ICU placeholder or rich-text tag
that does not match across them, and on an empty string. It also lists
every string identical in both languages, which is either English still
waiting for a translator or deliberate — mark the deliberate ones with a
`_<key>_note` beside them in `messages/ne.json` saying why, as
`site._tagline_note` does for the brand name. It cannot read Nepali, and
none of it replaces the §6.4 review by a Nepali speaker.

The other two audits read a **built** app, not the dev server, because `next dev`
measures its own overhead and serves unoptimised assets:

```bash
npm run build && npm start
npm run audit:a11y
npm run audit:lighthouse
```

Both drive Playwright's Chromium, so `npx playwright install chromium`
once. `AUDIT_BASE_URL` points them somewhere other than localhost:3000.

### URLs

English is served unprefixed — `/artworks`, `/about` — and Nepali under
`/ne` with romanised slugs, `/ne/kalakriti`. `/en/...` redirects to the bare
path, so each page has exactly one address.

Never hand-write a locale into a path. `localePath` and `absoluteUrl` in
`src/lib/seo/urls.ts` resolve both sides correctly; `/ne/artworks` does not
exist, and `/en/artworks` is a redirect.

### Scheduled work

`/api/cron/sweep` expires lapsed reservations and must be called about once a
minute by an external scheduler:

```
* * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/sweep
* * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/email
```

Nothing else calls either one. Without the first, an abandoned cart holds a
painting until someone else happens to try to buy the same one. Without the
second, no order confirmation or password reset is ever delivered — the
messages queue in the outbox and wait.

### Email

Nothing sends mail inline. An action that causes an email writes a row to the
outbox and returns, and the worker above delivers it. That is what stops a
slow provider slowing down checkout, and what stops a confirmation going out
for an order that failed to save.

With no `EMAIL_TRANSPORT` configured, messages render and go to the server
log — which is how the password reset link is reachable in development. The
admin dashboard says plainly when nothing is being delivered.

### Artwork images

Images render through `ProtectedImage`, which blocks right-click saving,
dragging, text selection, the iOS long-press menu and printing, and dims the
full-size view when the tab loses focus.

Uploads go through `src/lib/media/`: every file is decoded before it is
trusted, EXIF (including GPS) is stripped, and derivatives are capped at
1600px on the longest edge — large enough to look right on any screen, too
small to print a 90cm canvas. The photographer's original is kept in
`.media-masters/`, outside the web root, and no route serves it.

Each image carries a **crop focus** — two fractions saying where the
subject is. The site shows one photograph at several shapes (a 3:4 hero
card, a 4:5 grid tile, a 96px cart thumbnail) and a centre crop takes the
top off a portrait or halves a horizon. The focus is detected on upload
from sharp's attention analysis and becomes the CSS `object-position`
everywhere the image is cropped; an editor can click the picture in the
admin to move it, which on artwork is routine — the detector is a
heuristic and it is often wrong about paintings.

**None of that stops a screenshot, and nothing in a browser can.** The pixels
have to reach the screen to be looked at, so the operating system's own
capture tool, a phone camera or a reader-mode extension will always get
them. What actually protects the work is never serving a usable resolution —
a screen-sized JPEG is no use for printing a 90cm canvas — plus visible
watermarking and a takedown process. The first of those needs the media
pipeline, which is not built yet; see PROGRESS.md.

## Blog and pages CMS

Editorial content lives in a **separate SQLite database** through Prisma,
while the catalogue, orders and accounts stay in MongoDB. That split was a
deliberate instruction rather than drift; it costs two migration stories and
two backup stories, and nothing in the CMS references the catalogue, which
is what keeps it workable.

| Area | Path |
|---|---|
| Posts | `/admin/posts` — editor role or above |
| Pages | `/admin/pages` |
| Public blog | `/blog`, `/blog/<slug>` |
| Public pages | `/<slug>` |

The body editor is Tiptap: headings H1–H4, bold, italic, underline,
strikethrough, text and highlight colour, alignment, lists, quotes, links,
inline image upload, undo/redo, clear formatting, and a paste handler that
strips Word's `mso-` styling.

**Editor HTML is sanitised on the way in, never on the way out.** A render
that forgets to sanitise is a stored-XSS hole; a store that forgets is one
bad row. `/api/upload` is closed to anyone below editor, decodes every file
with sharp before believing its `Content-Type`, re-encodes to WebP, strips
EXIF, and names the file itself so a caller cannot choose the path.

Pages cannot claim a slug the application already owns — the reserved list
in `src/lib/cms/slug.ts` covers every route in both languages.

Both the uploads directory and the SQLite file are gitignored, as is the
generated Prisma client; `npm ci` regenerates it through `postinstall`.

## Changing a Mongoose schema

The model registry is cached on `globalThis` so that Next's hot reload
does not exhaust connections. That cache holds the SCHEMA too, so adding
a field and saving the file is not enough — with `strict` on, writes to
the new path are silently discarded until the dev server is restarted.
Silently is the problem: the action succeeds and the value never appears.
Restart after any schema change.

## Certificates of authenticity

A certificate is issued for each artwork when an order's payment is
confirmed, and anyone holding the printed card can check it at
`/verify/<code>` — including a future owner the gallery has never met,
which is the point. A certificate nobody can check is decoration.

The verification page shows the work, the artist and whether the
certificate is live. **Never the buyer:** the person checking is often not
the person who bought it, and the gallery has no business disclosing its
customer to them.

## Project principles

- **The artwork is the interface.** Chrome recedes; images lead.
- **Bilingual by construction.** Every component is designed and tested in both scripts from the first commit, never translated in afterwards.
- **Inventory integrity is a financial control.** Originals are one-of-one; an original must never be sold twice. Availability is claimed with a single-document atomic update guarded by a unique index, never from a cached value.
- **Accessible by default.** WCAG 2.2 Level AA on all public templates.

## Build status

- [x] 1. Scaffold — Next.js + TypeScript + Tailwind
- [x] 2. Design tokens and bilingual typography
- [x] 3. i18n routing and language switcher
- [x] 4. Mongoose models and MongoDB
- [ ] 5. Media pipeline and deep-zoom tiling
- [x] 6. Artwork catalogue — admin, gallery grid, detail page
- [x] 7. Checkout — address, delivery zones, order placement, guest tracking
- [x] 8. Transactional email — outbox, worker, templates in both languages
- [ ] 9. Payment gateways — Khalti, eSewa, Fonepay *(blocked on credentials)*
