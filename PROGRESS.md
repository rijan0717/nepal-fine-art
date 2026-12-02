# Progress

What is built, what is not, and what is blocked. Tracked against
`Proposal v2.0`. Updated as work lands.

**Last updated:** 02/12/2026 (second update)

---

## Blockers

| # | Blocker | Impact | Owner |
|---|---|---|---|
| 1 | **No real PostgreSQL.** `prisma dev` provides PGlite (Postgres compiled to WASM), which is single-connection. Next's build runs parallel workers and dies with `P1017 Server has closed the connection`. | **`npm run build` cannot complete.** Nothing can deploy. The §10.5 concurrency tests cannot run. | Needs a Neon (or equivalent) connection string |
| 2 | **No `.env` in the repo.** Permission settings block writing it. | App will not start without it. See `.env.example`. | Create locally |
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
- [x] `next-intl` locale routing, `/en` and `/ne`
- [x] Localised pathnames with romanised Nepali slugs (`/ne/kalakriti`)
- [x] Language switcher preserving the current page
- [x] Reciprocal `hreflang` + `x-default`
- [x] Message catalogues, English fallback with `isFallback` flag
- [x] Brand name kept in Latin in every locale
- [x] Translatable content fields throughout (`<field>En` / `<field>Ne`)

### Data model (§10.4)
- [x] 25 Prisma models, PostgreSQL
- [x] Prisma 7 with driver adapter and `prisma.config.ts`
- [x] Seed data: artist, 6 themes, 3 categories, 3 places, 3 artworks, admin + translator
- [x] Migrations: `init`, `translatable_medium`

### Integrity (§10.5)
- [x] 11 database constraints applied and verified present
- [x] Partial unique index: one `ACTIVE` reservation per original
- [x] `CHECK`: originals forced to quantity 1
- [x] One order line per original, ever
- [x] Idempotency key unique on `Payment` (duplicate callback is a no-op)
- [x] Row-locked reservation (`SELECT … FOR UPDATE`, Serializable)
- [x] 15-minute hold, expiry swept by job rather than page load
- [x] Artwork on loan refused even when status says available
- [x] Order state machine held as data, validated inside the transaction

### Authentication (§5.3)
- [x] Argon2id hashing at OWASP minimums
- [x] Access JWT (15 min) + rotating refresh token, hashed in database
- [x] Refresh reuse detection revokes the session family
- [x] Login/registration do not reveal which emails are registered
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

### SEO (§8)
- [x] `VisualArtwork` + `Offer` JSON-LD generated from the record
- [x] `sitemap.xml` with cross-locale alternates
- [x] `robots.txt` with the facet indexation policy
- [x] Per-page metadata, both languages
- [x] Cached queries with tag invalidation; artwork pages prerendered

---

## Not done

### Commerce — the main gap
- [ ] **Checkout address and shipping step** — province/district/municipality, zones, rates
- [ ] **Payment integrations** — Khalti, eSewa, Fonepay *(blocked: credentials)*
- [ ] **Bank transfer with receipt upload** and admin verification
- [ ] **Cash on delivery** for approved areas
- [ ] **Order creation from a reserved cart** — currently the reservation is taken and the flow stops
- [ ] Order number generation
- [ ] PDF invoice
- [ ] Guest order tracking by order number + email, and magic link
- [ ] Cart merge on login (§5.2)
- [ ] Multi-currency display
- [ ] Abandoned-cart recovery
- [ ] Framing configurator
- [ ] Gift options

### Infrastructure
- [ ] **Transactional email outbox** (§10.5 rule 7) — nothing emails anyone yet
- [ ] **Job queue and scheduler** — reservation sweep exists as a function but nothing calls it
- [ ] **Media pipeline** — image upload, AVIF/WebP, deep-zoom tiles. *No artwork images exist; cards show placeholders*
- [ ] **Search engine** (Meilisearch) for Devanagari + romanised Nepali
- [ ] CI/CD pipeline and quality gates (§14.6)
- [ ] Rate limiter moved to a shared store (currently in-process)

### Content and pages
- [ ] Journal / culture articles
- [ ] Interactive Nepal map and place pages
- [x] Commissions page and brief form  *(done)*
- [x] Press kit page  *(done)*
- [x] About, contact, FAQ with FAQPage structured data  *(done)*
- [ ] Legal and policy pages
- [ ] Certificate of authenticity + `/verify/{code}` page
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
- [ ] Automated tests — **none written yet**
- [ ] Integrity tests (`scripts/verify-integrity.mjs` exists; needs real Postgres)
- [ ] Accessibility audit, axe in CI
- [ ] Lighthouse budgets in CI
- [ ] Localisation QA pass

---

## Known issues

| Issue | Severity | Note |
|---|---|---|
| Nepali copy is unreviewed | **High** | All Nepali strings were written during development and have **not** been checked by a Nepali speaker. §6.4 makes artist review a mandatory gate before publishing. |
| No artwork images | Medium | Cards and detail pages show placeholder tones. Needs the media pipeline and real photography. |
| Rate limiter is in-process | Medium | Will not survive a restart or span instances. Must move to a shared store before scaling. |
| Admin area is English only | Low | Deliberate — it is an internal tool. The content edited through it is bilingual. |
| No `Suspense` around some admin reads | Low | Admin pages are `instant = false`, so they render per request. Fine for an internal tool. |
