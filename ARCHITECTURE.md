# Architecture

How this repository is organised, and the rule that decides where a new file
goes.

## The rule

**Routes stay thin. Logic lives in `src/lib`. Anything rendered more than once
lives in `src/components`.**

A file under `src/app` should read like a page: fetch what it needs, check who
is asking, hand off to a component. When a route file starts containing
business rules, those rules belong in `src/lib/<domain>/`.

## Layout

```
src/
├── app/                          Routes only — thin, no business logic
│   └── [locale]/                 Every public route is locale-scoped
│       ├── (auth)/               Route group: no URL segment, shared intent
│       │   ├── login/
│       │   └── register/
│       ├── admin/                Internal tool. Monolingual English, noindex
│       │   ├── layout.tsx        Role guard for the whole area
│       │   ├── page.tsx          Dashboard
│       │   └── artworks/         List · new · [id]
│       ├── layout.tsx            Root layout: fonts, header, i18n provider
│       └── page.tsx              Home
│
├── components/
│   ├── admin/                    Admin-only components
│   ├── auth/                     Sign in and sign up
│   ├── cart/                     Cart contents, add-to-cart, indicator
│   ├── forms/                    Contact and commission form
│   ├── gallery/                  Artwork card, grid, actions
│   ├── layout/                   Site header, footer, language switcher
│   └── ui/                       Shared primitives (Field, FormError)
│
├── i18n/
│   ├── routing.ts                Locales, localised pathnames — the source of truth
│   ├── navigation.ts             Locale-aware Link and router
│   └── request.ts                Per-request messages and formats
│
├── lib/
│   ├── artworks/
│   │   ├── schema.ts             Zod validation, slugs, size bands
│   │   └── actions.ts            Server actions: create, update, archive
│   ├── auth/
│   │   ├── password.ts           Argon2id hashing
│   │   ├── session.ts            Access and refresh tokens, rotation
│   │   ├── guards.ts             Role hierarchy and route guards
│   │   ├── google.ts             Google OIDC: PKCE, id_token verification
│   │   ├── reset.ts              Password reset request and redemption
│   │   └── actions.ts            Server actions: register, login, logout
│   ├── inquiries/                Enquiries, offers, commissions, waitlist
│   ├── orders/
│   │   ├── reservations.ts       Atomic holds — the double-sale guard
│   │   ├── state-machine.ts      Legal order transitions, as data
│   │   ├── order-number.ts       Unambiguous, random, customer-facing
│   │   ├── checkout.ts           Held cart -> order. Prices computed here.
│   │   ├── queries.ts            One customer's view of their own order
│   │   ├── actions.ts            Admin: advance status, verify payment
│   │   └── actions-checkout.ts   Public: place an order, look one up
│   ├── shipping/nepal.ts         Provinces, districts, zones, rates (pure)
│   ├── email/
│   │   ├── outbox.ts             Enqueue here; the worker sends later
│   │   ├── templates.ts          Both languages, text and HTML
│   │   ├── transport.ts          log (default) or Resend
│   │   └── retry.ts              Backoff schedule, kept pure for tests
│   ├── security/rate-limit.ts    Shared counters in MongoDB
│   ├── security/cron-auth.ts     Shared secret for scheduler endpoints
│   ├── seo/urls.ts               The only place a locale enters a path
│   └── db/
│       ├── mongoose.ts           Cached connection, transaction capability
│       ├── models/               Mongoose schemas — the data model
│       └── index.ts              Re-exports: connectDb and every model
│
├── styles/
│   ├── globals.css               Design tokens (@theme) and script-aware type
│   └── fonts.ts                  Four families across two scripts
│
└── middleware.ts                 Locale detection and routing

app/api/cron/sweep                Reservation expiry.
app/api/cron/email                Transactional email worker.
                                  Both need an external scheduler and
                                  CRON_SECRET; see the README.

.github/workflows/ci.yml          Typecheck, lint, test, seed, verify, build.

scripts/
├── seed.mjs                      Development data
├── sync-indexes.mjs              Creates the integrity indexes, idempotently
├── verify-integrity.mjs          Asserts those guarantees against the database
└── verify-checkout.mjs           Asserts the order and stock guarantees
```

## Conventions

**Domain folders, not type folders.** `lib/artworks/` holds everything about
artworks. A folder called `validators/` or `helpers/` that collects unrelated
things by shape is how a codebase becomes hard to navigate.

**Server actions live beside their schema**, in `lib/<domain>/actions.ts`, not
in the route that happens to call them first. Two routes usually end up
needing the same action.

**Translatable fields are paired paths**, `<field>En` and `<field>Ne`.
English is required and is the documented fallback; Nepali is nullable.

**`src/i18n/routing.ts` is the single source of truth for URLs.** Adding a
page means adding its pathname there. TypeScript then fails the build on any
`Link` to a route that does not exist — which is how the missing `/login` and
`/register` entries were caught rather than shipped as dead links.

## Authorisation

Checked in **two** places, deliberately:

1. `app/[locale]/admin/layout.tsx` guards the whole admin area.
2. Every server action calls `requireRole()` itself.

The layout guard alone is not enough. Server actions are reachable directly
over HTTP and never pass through the layout component, so a layout-only check
protects the view and not the operation.

Roles are ranked `CUSTOMER < TRANSLATOR < EDITOR < ADMIN`. `TRANSLATOR` is
separate rather than merely lower, so Nepali review can be delegated to
someone trusted with language without also granting access to orders.

Unauthorised access returns **404, not 403** — a 403 confirms to a prober
that the path exists and is worth attacking.

## Sign-in

Three ways in, one session out. Google and the password form both end at
`createSession`, so every guard downstream sees the same rotating refresh
token and nothing has to ask *how* a visitor signed in.

Google is wired directly to its OIDC endpoints (`lib/auth/google.ts`, routes
under `app/api/auth/google/`) rather than through an auth framework. Adding
one would mean running two session systems side by side and choosing which
the admin guards trust. The flow is authorization code + PKCE, with `state`
and the PKCE verifier held in short-lived httpOnly cookies; the `id_token` is
verified against Google's published keys, and an unverified Google email is
refused outright — accepting one would let anyone who can register that
address at Google take over the matching account here.

Linking an existing password account to a Google identity happens only on a
verified email match, for the same reason.

**Every failed sign-in says the same thing.** "No such account", "wrong
password" and "that account uses Google" are one message (`NO_MATCH`), and
the password reset form confirms identically whether or not the address
exists. Distinguishing them would turn either form into an account
enumeration oracle.

Password reset tokens are 256 bits of random stored as a SHA-256 hash, live
for an hour, and are claimed with a conditional `findOneAndUpdate` so a
double submission cannot redeem one twice. Redeeming a reset revokes every
existing session for that user. **Delivery is not implemented** — there is no
transactional email yet, so the link is logged in development only.

## Where integrity is enforced

Inventory and money rules (proposal section 10.5) are enforced in the
**database**, as indexes and schema validators created by
`scripts/sync-indexes.mjs`:

- a partial unique index permitting one `ACTIVE` reservation per original
- originals held to a quantity of exactly one
- one order line per original, ever
- non-negative money on orders, payments and artworks

They are duplicated in Zod for good error messages, but the database is the
guarantee. Application checks only hold on the paths someone remembered to
add them to; an index holds on every path, including seeds, bulk import, a
future mobile client and a manual `mongosh` session.

MongoDB has no row locks and no `SELECT … FOR UPDATE`, so a claim on an
original is made as a **single-document atomic update** — a conditional
`findOneAndUpdate` whose filter includes the state being claimed from — rather
than read-then-write inside a transaction. The unique index is what makes a
lost race fail loudly instead of silently double-selling. `supportsTransactions()`
in `lib/db/mongoose.ts` exists so code that could benefit from a transaction
can opt in where a replica set is available and fall back cleanly where it is
not; nothing in the data model depends on one.
