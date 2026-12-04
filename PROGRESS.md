# Progress

What is built, what is not, and what is blocked. Tracked against
`Proposal v2.0`. Updated as work lands.

**Last updated:** 04/12/2026 (eleventh update — account area, policies,
places and map, glossary, translation workflow, commissions, USD prices)

---

## Blockers

| # | Blocker | Impact | Owner |
|---|---|---|---|
| 1 | **No `.env.local` in the repo.** Writing it is blocked by permission settings. | App will not start without it. Every variable is listed in the README; `CRON_SECRET` is new and the reservation sweep is inert without it. | Create locally |
| 2 | **No email provider.** The outbox, worker and templates are built; no transport is configured, so messages queue and are written to the server log instead of delivered. | Order confirmations and password resets reach nobody until `EMAIL_TRANSPORT` and a key are set. The admin dashboard states this plainly. | Gallery — choose a provider |
| 3 | **No payment gateway credentials.** Khalti / eSewa / Fonepay merchant onboarding. | Payment cannot be integrated beyond sandbox stubs. §13 flags this as long-lead. | Gallery |

---

## Done

### Foundation
- [x] Next.js 16 (App Router, RSC), TypeScript strict, Tailwind v4
- [x] Design tokens as `@theme` CSS variables
- [x] Bilingual typography — Cormorant Garamond + Inter (Latin), Noto Serif + Noto Sans Devanagari
- [x] Script-aware leading so Devanagari is not clipped
- [x] `/type-test` bilingual specimen page (noindex)
- [x] CONTRIBUTING.md, ARCHITECTURE.md

### Internationalisation (§7)
- [x] `next-intl` locale routing — English unprefixed at `/`, Nepali at `/ne`
- [x] `/en/…` redirects to the bare path, so each page has one address
- [x] `localePath` / `absoluteUrl` helpers; no locale is written into a path by hand
- [x] Localised pathnames with romanised Nepali slugs (`/ne/kalakriti`)
- [x] Language switcher preserving the current page
- [x] Reciprocal `hreflang` + `x-default`
- [x] Message catalogues, English fallback with `isFallback` flag
- [x] Brand name kept in Latin in every locale
- [x] Translatable content fields throughout (`<field>En` / `<field>Ne`)

### Data model (§10.4)
- [x] Mongoose models on MongoDB (`src/lib/db/models/`)
- [x] Cached connection pool, `bufferCommands` off so a dead database fails fast
- [x] `npm run db:indexes` creates the integrity indexes idempotently
- [x] Seed data: artist, 6 themes, 3 categories, 3 places, 3 artworks, admin + translator
- [x] No replica set required — the model avoids multi-document transactions

### Integrity (§10.5)
- [x] Integrity enforced by indexes, applied and verified present
- [x] Partial unique index: one `ACTIVE` reservation per original
- [x] Originals held to quantity 1
- [x] One order line per original, ever
- [x] Idempotency key unique on `Payment` (duplicate callback is a no-op)
- [x] Reservation claimed by conditional `findOneAndUpdate` — one atomic document update, guarded by a unique index
- [x] 15-minute hold, expiry swept by job rather than page load
- [x] Artwork on loan refused even when status says available
- [x] Order state machine held as data, validated before the write

### Authentication (§5.3)
- [x] Argon2id hashing at OWASP minimums
- [x] Access JWT (15 min) + rotating refresh token, hashed in database
- [x] Refresh reuse detection revokes the session family
- [x] Login/registration do not reveal which emails are registered
- [x] Google sign-in (OIDC, authorization code + PKCE, id_token verified against Google JWKS)
- [x] Unverified Google emails refused; account linking only on a verified match
- [x] Password reset: hashed single-use token, one hour, atomic redemption, revokes all sessions
- [x] Show/hide password toggle, keyboard reachable and announced
- [x] Sign in / Create account in the header on every page, signed-in state server-rendered
- [x] Roles `CUSTOMER < TRANSLATOR < EDITOR < ADMIN`
- [x] Guards in layout **and** in every server action
- [x] Unauthorised returns 404, not 403
- [x] Login and registration pages

### Admin
- [x] Dashboard with counts and a "Needs Nepali" queue
- [x] Artwork list with filters and bilingual search
- [x] Artwork create / edit / archive (soft delete), bilingual form
- [x] Audit log on every change
- [x] Order list and order detail with timeline
- [x] Order status advancement through the state machine
- [x] Enquiry inbox with workflow statuses

### Storefront
- [x] Home — featured works, themes
- [x] Gallery — crawlable theme filters, pagination, static shell + streamed results
- [x] Artwork detail — specs, story, related works
- [x] Artist page — biography, statement, exhibitions
- [x] Themes index
- [x] Sold archive stays published (§5.1)
- [x] Sold-page recapture: commission + waitlist instead of a dead end
- [x] About, Contact, Commissions, FAQ and Press kit pages
- [x] Site footer linking every secondary page (internal linking, §8.1)
- [x] FAQ with `FAQPage` structured data in both languages (§8.4)

### Commerce
- [x] Guest cart in localStorage, survives refresh, syncs across tabs
- [x] Cart re-validated against the catalogue on load
- [x] All-or-nothing checkout reservation
- [x] Enquiry, offer and waitlist capture with honeypot and rate limiting
- [x] **Checkout page** — contact, address, delivery and payment in one form
- [x] All 7 provinces and 77 districts; district validated against its province
- [x] Delivery zones and rates (valley / domestic), free over a threshold
- [x] Cash on delivery, restricted by zone and order value, enforced server-side
- [x] **Order creation from a reserved cart** — prices and totals computed
      server-side from the held reservations, never from the browser
- [x] Order numbers: random, unambiguous alphabet, unique index with retry
- [x] A placed order's hold survives the expiry sweep
- [x] Order confirmation page, reachable by a hashed single-use tracking token
- [x] Guest order tracking by order number + email, with a customer timeline
- [x] Admin sees the order, advances it, and confirming payment marks it sold

### Transactional email (§10.5 rule 7)
- [x] Outbox model — enqueue, never send inline
- [x] Unique dedupe key, so a replayed action cannot send twice
- [x] Worker at `/api/cron/email`, claiming each message atomically so two
      workers cannot both send it
- [x] Widening retry backoff spanning most of a day, then ABANDONED
- [x] Pluggable transport: log (default) or Resend, no SDK dependency
- [x] Templates in both languages, text and HTML, with escaping
- [x] Wired to order placed, order status change and password reset
- [x] Admin dashboard says when nothing is being delivered

### Catalogue
- [x] **Antique & Vintage category**, browsable from the gallery
- [x] Category filter row alongside the theme filter, both crawlable, each
      preserving the other's selection
- [x] Categories in the sitemap with cross-locale alternates

### Artwork image protection
- [x] `ProtectedImage` everywhere an artwork is shown
- [x] Right-click, drag, selection and iOS long-press blocked
- [x] Transparent shield layer so "Save image as…" never targets the file
- [x] Printing omits the image and prints a copyright line instead
- [x] Full-size view dims when the tab loses focus
- [x] **Downscale on upload to 1600px** — the part that actually protects
      the work: a copied file cannot be printed at a useful size
- [x] Visible watermarking, optional, via `MEDIA_WATERMARK`
- [x] EXIF stripped, including GPS from phone photography
- [x] Masters kept outside the web root; no route serves them

### Continuous integration (§14.6)
- [x] GitHub Actions: typecheck, lint, test, indexes, seed, integrity, build
- [x] Runs against a throwaway MongoDB service container
- [ ] Accessibility (axe) and Lighthouse budgets in CI

### Admin panel
- [x] Grouped sidebar — Overview, Catalogue, Shop, Writing, People — with
      the current section marked and counts on what is waiting
- [x] Items filtered by role, so nobody is shown a link they cannot open
- [x] Dashboard leads with **what needs attention**, then quick actions,
      then the numbers; zero-count tiles are hidden rather than shown as
      reassuring noise
- [x] Analytics: confirmed revenue (money actually received, not orders
      placed), last 30 days, average order, orders by status, catalogue
      and content counts, latest orders
- [x] Quick "add" actions for artwork, blog post and page
- [x] Admin is no longer wrapped in the storefront header and footer — a
      `(site)` route group carries that chrome, so no URL changed

### Home page
- [x] Hero showcase — an arc of work that slides on its own, with the
      headline, an "Explore the art" call to action, tap-to-advance,
      prev/next and a counter
- [x] Sourced from published artwork that has a photograph; falls back to
      the typographic hero when none does, so a part-photographed
      catalogue never opens with an empty band
- [x] Size, rotation, drop and slide are one transform under one
      transition, so a piece grows as it arrives rather than after
- [x] Autoplay pauses on hover and focus, has a real pause control, and is
      off entirely under `prefers-reduced-motion` (WCAG 2.2.2)
- [x] Only the centre piece is in the tab order

### Artwork crop focus
- [x] Detected on upload from sharp's attention analysis
- [x] Editor can click the image in the admin to move it, with the preview
      cropped live so the effect is visible rather than described
- [x] Applied as `object-position` on the hero, the gallery cards and the
      cart — the three places one photograph is cropped differently
- [x] Images uploaded before this existed default to centre

### Certificates of authenticity (§12)
- [x] Issued automatically when an order's payment is confirmed
- [x] Idempotent by artwork — a piece cannot be certified twice
- [x] Public `/verify` and `/verify/<code>`, in both languages
- [x] Codes use the lookalike-free alphabet and accept any sane typing
- [x] A withdrawn certificate still answers, saying it was withdrawn —
      "not found" would read as a typo to whoever holds the card
- [x] The owner is never shown: whoever is checking is often not the buyer
- [x] Admin list, with withdraw and restore, audited

### Payments
- [x] Receipt upload, authorised by the tracking token or account ownership
- [x] Receipts stored OUTSIDE the web root — a bank slip carries an account
      number, so there is no URL to one
- [x] Served only through an admin-guarded route, as an attachment, never
      rendered inline
- [x] Images decoded and re-encoded; PDFs checked by magic bytes
- [x] Rate limited, since the endpoint is unauthenticated and writes a file
- [x] Verifying the payment is a separate action from advancing the order,
      so one mis-click cannot both confirm money and release the artwork

### Platform hardening
- [x] Security headers on every response: CSP, HSTS (production), X-Frame-Options,
      X-Content-Type-Options, Referrer-Policy, Permissions-Policy; `X-Powered-By` off
- [x] Rate limiting moved to MongoDB — shared across instances, survives restart,
      TTL-swept, fails open
- [x] `/api/cron/sweep`, bearer-authenticated with a timing-safe comparison,
      404 rather than 401, closed by default when the secret is unset
- [x] Order number alone is never a credential — the token or the account is

### Tests
- [x] `npm test` — 35 unit tests over the state machine, delivery zones and
      order numbers
- [x] `npm run db:verify:checkout` — proves the order/stock guarantees against
      a live database, including sweep survival

### Customer account area (§5.2)
- [x] `/account` — profile, preferred language, marketing consent with the
      date it was given
- [x] Password change, or first password for an account created through
      Google; every other session revoked on success
- [x] "Sign out everywhere", with the live session count beside it
- [x] `/account/orders` — this account's own orders, newest first
- [x] `/account/addresses` — full CRUD, one default enforced, validated
      against the same province/district rules as the checkout
- [x] `/account/wishlist` — saved work, rendered with the gallery card
- [x] "Save this work" on every artwork page, suspended so the page stays
      prerendered
- [x] Signed-out visitors are REDIRECTED to sign in, not 404'd — the admin's
      404 is wrong for a page linked in the header
- [x] `?next=` carries a KEY, not a path, so the sign-in page cannot be
      turned into an open redirect
- [x] Signed-in visitors reaching /login or /register now get a panel with
      the dashboard, their account and sign-out, instead of a silent bounce
      to the home page
- [x] Email address is deliberately NOT editable: no verified-email
      transport exists yet, and changing it unverified is account takeover

### Legal and policy pages
- [x] Six policies — terms of sale, privacy, delivery, returns, cookies,
      copyright — at `/policies` and `/policies/<slug>`
- [x] Content in the repository, not the CMS: a policy change should be a
      reviewable diff with a date, not an editor's unlogged save
- [x] One slug in both locales, so a link in an email survives a language
      switch
- [x] Each page says plainly that it is a draft awaiting legal review, and
      the Nepali pages say the terms are published in English
- [x] Linked from the footer on every page, and in the sitemap

### Places and the map (§6)
- [x] `/places` grouped by province, reading the province list from
      `lib/shipping/nepal.ts` rather than a second copy
- [x] `/places/<slug>` with `Place` + `GeoCoordinates` structured data and
      the work painted there
- [x] `/map` — pins plotted from real latitude and longitude
- [x] No invented outline of Nepal: the border is not drawn, because a
      border sketched from memory would be confidently wrong. The projection
      is ready for a licensed GeoJSON whenever there is one
- [x] Every pin is also a link in a list below, which is the version that
      works on a keyboard, a screen reader and a small screen
- [x] Places with no coordinates are listed rather than dropped

### Glossary
- [x] `/glossary` — 23 terms across painting, materials, iconography,
      festivals, places and peoples
- [x] `DefinedTermSet` structured data, each term with its own anchor so an
      artwork page can link straight to "paubha"
- [x] Client-side filter that matches romanised, Devanagari and definition
      text, over HTML that is fully server-rendered

### Translation workflow (§6.4, §7)
- [x] `/admin/translations` — a queue of what is MISSING, by kind, with
      reader suggestions counted against each record
- [x] Side-by-side editor: English as text on the left, Nepali inputs on the
      right. A translator cannot edit the English source
- [x] One registry (`lib/translations/registry.ts`) drives the queue, the
      editor, the suggestion form and the accept action — and is the
      allowlist that stops a field name from a form reaching a `$set`
- [x] TRANSLATOR writes and marks TRANSLATED; only EDITOR marks REVIEWED.
      A re-edited REVIEWED record drops back, because the review approved
      the text that was there
- [x] Public "Suggest Nepali" under any text a Nepali reader is shown in
      English, with honeypot and rate limiting
- [x] `/admin/suggestions` — accept (applies it) or reject, both audited
- [x] Machine translation as a DRAFT, pluggable and off by default: NLLB-200
      locally (free, no key, 200 languages), Claude, or Google. It fills the
      box; it never ticks the box

### Commissioned work
- [x] `/commissions` rebuilt: the portfolio first, the brief form second
- [x] `/commissions/<slug>` — what was asked for, how it was made, how many
      weeks it took
- [x] Its own collection, not an Artwork with a flag: a commission has no
      price, no stock and no reservation, and one forgotten condition would
      have offered a client's painting for sale
- [x] Admin CRUD with bilingual side-by-side fields and image upload through
      the same decode-and-downscale pipeline the catalogue uses
- [x] Brief form now takes a working title, size, budget, deadline and up to
      three reference photographs — stored privately, re-encoded to strip
      the GPS tag off a photograph of someone's living room
- [x] WhatsApp and call buttons, with the message pre-written, shown only
      when the gallery has configured the numbers

### Admin users
- [x] `/admin/users` — accounts with email, phone, role and order count,
      searchable by name, email or phone
- [x] Phone numbers are DERIVED (default address → last order → enquiry) and
      the screen says which, because "their number" and "the number on their
      last order" are different claims
- [x] `/admin/users/<id>` — addresses, orders, enquiries, role changes
- [x] Role changes: never your own, never the last administrator, always
      audited, and every session of that user revoked so a demotion is not
      delayed fifteen minutes by a stale access token

### Orders, WooCommerce-style
- [x] Views along the top with counts: All, Needs attention, Active,
      Completed, Cancelled & refunded, Trash
- [x] Trash is a soft delete that hides an order from the working lists and
      nothing else — it does not cancel, refund or release the artwork, and
      the trash view says so
- [x] "Holds" view showing live reservations, which is the nearest honest
      equivalent of a draft order: an order here exists only once placed

### Prices in USD
- [x] Prices now read NPR, not Rs
- [x] Approximate USD beside the rupee price on artwork pages and cards,
      from Nepal Rastra Bank's published daily rate (the SELL rate, which is
      what a foreign buyer actually meets)
- [x] Rounded to the nearest ten or hundred dollars, never to the cent
- [x] Fetched once per render however many prices are on the page, cached
      for hours, and shown as nothing at all if the rate cannot be had

### Blog and page images
- [x] Featured image and the additional images are now one slideshow at the
      top, rather than a grid dumped below the body
- [x] No autoplay, inactive slides removed from the tab order, swipe and
      arrow keys, polite live region

### SEO (§8)
- [x] `VisualArtwork` + `Offer` JSON-LD generated from the record
- [x] `sitemap.xml` with cross-locale alternates
- [x] `robots.txt` with the facet indexation policy
- [x] Per-page metadata, both languages
- [x] Cached queries with tag invalidation; artwork pages prerendered

---

## Not done

### Commerce — what is left
- [ ] **Payment integrations** — Khalti, eSewa, Fonepay *(blocked: credentials)*
- [x] **Bank transfer receipt upload** — the buyer attaches a photo or PDF
      from the confirmation page, guest or signed in; the admin downloads
      it and marks the payment received or not
- [ ] Bank account details are still not *sent* — that needs the email
      provider, not more code
- [ ] PDF invoice
- [ ] Magic-link order access (number + email works today)
- [ ] Cart merge on login (§5.2) *(the account area now exists; merging
      the guest cart into it is still to do)*
- [x] USD display beside the rupee price  *(done — settlement is still NPR
      only; a second settlement currency is a payment-gateway question)*
- [ ] Abandoned-cart recovery
- [ ] Framing configurator
- [ ] Gift options

### Infrastructure
- [ ] **Email provider** — the outbox is built and working; a provider must be
      chosen and configured before anything is delivered
- [ ] **Job scheduler** — both `/api/cron/sweep` and `/api/cron/email` need an
      external scheduler pointed at them, once a minute. Neither runs on its
      own, and nothing else drives them.
- [x] **Media pipeline** — upload, decode-before-trust, downscale, AVIF/WebP/JPEG
      renditions, thumbnails, blur placeholders, admin upload and reordering
- [ ] Deep-zoom tile pyramid (the viewer's prerequisite)
- [ ] Object-storage adapter — the local-disk default will not survive a
      deploy on an ephemeral filesystem
- [ ] **Search engine** (Meilisearch) for Devanagari + romanised Nepali


### Blog and pages CMS
- [x] Prisma + SQLite, separate from the MongoDB catalogue
- [x] Full CRUD for posts and pages at `/admin/posts` and `/admin/pages`
- [x] Tiptap editor: H1–H4, bold, italic, underline, strikethrough, colour,
      highlight, alignment, lists, quotes, links, inline images, undo/redo,
      clear formatting, clean paste from Word
- [x] Featured image and multiple additional images
- [x] Auto slug from the title, editable, reserved-route protected
- [x] Draft/published, with publish date set once and kept
- [x] Tags on posts, deduplicated and case-folded
- [x] Public `/blog`, `/blog/[slug]` and `/[slug]`, published only
- [x] Server-side HTML sanitising on save; `/api/upload` guarded, decoded
      and re-encoded

### Content and pages
- [ ] Journal / culture articles — **the code is done; this needs writing.**
      The CMS, the `/blog` routes, the footer link and the sitemap entries
      are all in place. What is missing is articles, which is the gallery's
      job and not a build task.
- [x] Interactive Nepal map and place pages  *(done, without a drawn border)*
- [x] Commissions page and brief form  *(done)*
- [x] Press kit page  *(done)*
- [x] About, contact, FAQ with FAQPage structured data  *(done)*
- [x] Legal and policy pages  *(drafted; needs legal review)*

- [x] Customer account area (profile, addresses, orders, wishlist)  *(done)*
- [x] Glossary  *(done)*
- [x] Translation workflow UI and "Suggest Nepali"  *(done)*

### Conversion features (§7 of this file's proposal)
- [ ] Deep-zoom viewer
- [ ] Browse by colour / by size
- [ ] 2D scale visualiser
- [ ] Audio narration
- [ ] Bikram Sambat festival calendar
- [ ] Scrollytelling exhibition

### Quality (§16)
- [x] Unit tests for the pure logic (state machine, zones, order numbers)
- [ ] Integration tests for the order action itself
- [ ] Integrity tests (`scripts/verify-integrity.mjs` exists; needs a seeded MongoDB)
- [ ] Accessibility audit, axe in CI
- [ ] Lighthouse budgets in CI
- [ ] Localisation QA pass

---

## Known issues

| Issue | Severity | Note |
|---|---|---|
| Policy text is not legally reviewed | **High** | The six policies at `/policies` were drafted during the build and have not been seen by a lawyer qualified in Nepal. Each page says so while `draft` is true in `lib/legal/policies.ts`. Clear that flag per policy once reviewed — not to tidy the page. |
| Policy bodies are English only | Medium | Deliberate. Titles and summaries are bilingual; the terms are not, because a mistranslated refund clause is worse than an untranslated one. The Nepali pages say so. Supply `bodyNe` and the page renders it with no code change. |
| The map has no outline of Nepal | Low | Pins are plotted from real coordinates inside the country's bounding box, so relative positions are correct, but the border is not drawn — sketching one from memory would be confidently wrong, including along a disputed stretch. Drop in a licensed GeoJSON and the existing projection fits it. |
| Machine translation is off by default | Low | `TRANSLATE_PROVIDER=none` unless configured. With NLLB-200 running locally it costs nothing and nothing leaves the machine; with Claude or Google it needs a key. Either way the output is a draft for the queue and never published unreviewed. |
| "Any language" is drafting, not routing | Medium | `lib/translations/languages.ts` can draft into thirteen languages, but the SITE is still built for two: en and ne have routes, message catalogues, romanised slugs and hreflang. Publishing a third locale is a routing and data-model change, not another row in that table. |
| Commission references are kept indefinitely | Low | A brief's reference photographs go to private storage and are never deleted. They are photographs of people's homes; a retention period belongs in the privacy policy and in a sweep job. |
| Nepali copy is unreviewed | **High** | All Nepali strings were written during development and have **not** been checked by a Nepali speaker. §6.4 makes artist review a mandatory gate before publishing. |
| No real photography | Medium | The pipeline works; the gallery still has to supply actual photographs. Cards show plain tones until then. |
| A Mongoose schema change needs a restart | Low | The model registry is cached on `globalThis` to survive hot reload, and that cache holds the schema. With `strict` on, writes to a newly added field are silently discarded until the dev server restarts — the action succeeds and the value never appears. Documented in the README. |
| Two databases | Medium | Editorial content is in SQLite via Prisma; everything else is in MongoDB. Two migration and backup stories, and no query can join a post to an artwork. Was an explicit instruction; moving the CMS to Mongoose would remove the split. |
| SQLite on local disk | Medium | Like the media pipeline, the CMS database is a file. On a platform with an ephemeral filesystem the content disappears on deploy. |
| `prisma` CLI pulls a vulnerable `effect` | Low | GHSA-7589-6fvf-x4pw, a ReDoS, reaches only through the Prisma CLI, which is a devDependency and not in the runtime path. The fix is a downgrade to Prisma 6, which would undo the v7 driver-adapter setup. |
| Refresh tokens no longer rotate on their own | Medium | Route guards had to stop rotating: rotation writes cookies, which throws inside a Server Component render and was 500-ing the whole admin area. Rotation now happens only at sign-in, so a refresh token lives its full 30 days. Reuse detection still works. Restoring periodic rotation needs a route handler to do it in. |
| The antique category is empty | Low | The category exists and is browsable; no artwork has been assigned to it yet. The admin artwork form already offers it. |
| Google sign-in untested end to end | Medium | The flow builds and typechecks but has never been run against real Google credentials — none are configured. Needs a console client and one manual pass before release. |
| Nepali auth copy is machine-written | Medium | The new `auth` namespace in `messages/ne.json` was written during development like the rest and needs the same artist review (§6.4). |
| No email is delivered until a provider is configured | **High** | The outbox, worker and templates work end to end, but with no `EMAIL_TRANSPORT` set the messages are written to the server log. Nothing is lost — they stay queued — but the buyer hears nothing. Blocks launch. |
| Image protection cannot stop a screenshot | **High** | `ProtectedImage` blocks right-click saving, dragging, printing and the iOS long-press menu, and dims when the tab loses focus. It does **not** stop a screenshot, and no browser code can: the pixels must reach the screen. The real protection is never serving a printable resolution, which needs the media pipeline, plus watermarking and a takedown process. Do not describe the site as screenshot-proof. |
| Delivery rates are placeholders | **High** | The figures in `src/lib/shipping/nepal.ts` and the Rs 50,000 cash-on-delivery ceiling stand in for the gallery's real courier contract and risk appetite. Confirm both before launch. |
| District names are Latin in both locales | Medium | Devanagari district names were deliberately not guessed — a misspelt place name on a shipping label is worse than a Latin one. Needs the artist, like the rest of the Nepali copy. |
| CSP allows `'unsafe-inline'` for scripts | Medium | Required by Next's bootstrap and the JSON-LD blocks. A nonce would make every page dynamic and cost the prerendering the SEO strategy depends on. Revisit if the app ever renders user-supplied HTML. |
| Admin area is English only | Low | Deliberate — it is an internal tool. The content edited through it is bilingual. |
| No `Suspense` around some admin reads | Low | Admin pages are `instant = false`, so they render per request. Fine for an internal tool. |
