# Nepal Fine Art Gallery

Bilingual (नेपाली / English) e-commerce and cultural gallery platform for the artist **Bishnu Shree** — original paintings, sketches and fine art, presented alongside the places, festivals and traditions of Nepal.

Built against `Proposal v2.0`.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React Server Components) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 (CSS-first config) |
| Database | MongoDB + Mongoose |
| i18n | next-intl — English at `/`, Nepali at `/ne` |
| Search | Meilisearch (Devanagari + romanised Nepali, typo tolerant) |
| Media | CDN object storage + pre-generated deep-zoom tiles |
| Jobs | Durable queue for reservation expiry, email outbox, feeds |

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

### Environment

Set these in `.env.local`:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Connection string. Defaults to `mongodb://127.0.0.1:27017/nepal_fine_art`, so a local `mongod` needs no configuration at all. |
| `AUTH_SECRET` | Signs session tokens. Minimum 16 characters — `openssl rand -base64 32`. |
| `NEXT_PUBLIC_SITE_URL` | Absolute origin for canonical URLs, sitemap and Open Graph. Also builds the Google redirect URI. |
| `GOOGLE_CLIENT_ID` | Optional. Google OAuth client. Leave unset and the "Continue with Google" button is simply not rendered. |
| `GOOGLE_CLIENT_SECRET` | Optional, as above. |
| `CRON_SECRET` | Required by `/api/cron/sweep`. Minimum 16 characters. Without it the sweep endpoint refuses every request, so reservations never expire. |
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
```

Nothing else calls it. Without the schedule an abandoned cart holds a painting
until someone else happens to try to buy the same one.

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
- [ ] 8. Payment gateways — Khalti, eSewa, Fonepay *(blocked on credentials)*
