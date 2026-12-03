# Progress

What is built, what is not, and what is blocked. Tracked against
`Proposal v2.0`. Updated as work lands.

**Last updated:** 03/12/2026 (tenth update — hero rebuild, admin panel)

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
- [ ] Cart merge on login (§5.2)
- [ ] Multi-currency display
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
- [ ] Journal / culture articles *(the CMS now covers this — needs content)*
- [ ] Interactive Nepal map and place pages
- [x] Commissions page and brief form  *(done)*
- [x] Press kit page  *(done)*
- [x] About, contact, FAQ with FAQPage structured data  *(done)*
- [ ] Legal and policy pages

- [ ] Customer account area (profile, addresses, orders, wishlist)
- [ ] Glossary
- [ ] Translation workflow UI and "Suggest Nepali"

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
