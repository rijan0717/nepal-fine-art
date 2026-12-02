# Nepal Fine Art Gallery

Bilingual (नेपाली / English) e-commerce and cultural gallery platform for the artist **Bishnu Shree** — original paintings, sketches and fine art, presented alongside the places, festivals and traditions of Nepal.

Built against `Proposal v2.0`.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React Server Components) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 (CSS-first config) |
| Database | PostgreSQL + Prisma |
| i18n | next-intl — locale routing `/en` and `/ne` |
| Search | Meilisearch (Devanagari + romanised Nepali, typo tolerant) |
| Media | CDN object storage + pre-generated deep-zoom tiles |
| Jobs | Durable queue for reservation expiry, email outbox, feeds |

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |

## Project principles

- **The artwork is the interface.** Chrome recedes; images lead.
- **Bilingual by construction.** Every component is designed and tested in both scripts from the first commit, never translated in afterwards.
- **Inventory integrity is a financial control.** Originals are one-of-one; an original must never be sold twice. Availability is verified under a row lock inside a transaction, never from a cached value.
- **Accessible by default.** WCAG 2.2 Level AA on all public templates.

## Build status

- [x] 1. Scaffold — Next.js + TypeScript + Tailwind
- [ ] 2. Design tokens and bilingual typography
- [ ] 3. i18n routing and language switcher
- [ ] 4. Prisma schema and PostgreSQL
- [ ] 5. Media pipeline and deep-zoom tiling
- [ ] 6. Artwork catalogue — admin, gallery grid, detail page
