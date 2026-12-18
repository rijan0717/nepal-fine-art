# Contributing

Working conventions for the Nepal Fine Art Gallery repository. These apply to
every change, however small.

---

## 1. Authorship

**All commits are authored by the repository owner.**

```
Author: rijan0717 <rijan.rentalbux@gmail.com>
```

Commit messages and pull request descriptions must **not** contain AI
attribution of any kind. Specifically, do not add:

- `Co-Authored-By: Claude ...` or any other `Co-Authored-By` trailer
- `Generated with ...` footers
- Any other tool, assistant or bot attribution

This is deliberate and non-negotiable: the commit history is the project's
record of authorship, and it should read as one author throughout. Anyone
— or any tool — producing commits in this repository follows this rule
without being asked each time.

Verify before pushing:

```bash
git log -3 --format='%an <%ae>%n%b'
```

---

## 2. Branching

**Never commit directly to `main`.** `main` is always deployable.

Create a branch for every feature, fix, chore or experiment:

```bash
git checkout main
git pull origin main
git checkout -b feat/artwork-detail-page
```

### Naming

| Prefix | Use for | Example |
|---|---|---|
| `feat/` | A new feature | `feat/guest-cart-merge` |
| `fix/` | A bug fix | `fix/devanagari-heading-clip` |
| `chore/` | Tooling, deps, config, CI | `chore/add-lighthouse-ci` |
| `docs/` | Documentation only | `docs/admin-user-guide` |
| `refactor/` | Behaviour-preserving change | `refactor/extract-price-formatter` |
| `test/` | Tests only | `test/checkout-reservation-race` |
| `perf/` | Performance work | `perf/artwork-image-budget` |

Use lowercase and hyphens. Keep it short and descriptive — name the thing,
not the ticket number.

### Lifetime

Branches are short-lived. Open a pull request early, merge within a few days.
A branch open for two weeks is a merge conflict waiting to happen.

---

## 3. Commit messages

[Conventional Commits](https://www.conventionalcommits.org/). The type matches
the branch prefix.

```
<type>(<optional scope>): <short imperative summary>

<optional body — what changed and WHY, not how>
```

**Good:**

```
fix(i18n): stop :lang(ne) overriding Tailwind text sizes

Unlayered CSS beats Tailwind's utility layer, so the :lang(ne) block
silently overrode every text-* utility and collapsed 64px headings to
19px. The rule now sets font-family and line-height only; size stays
with Tailwind.
```

**Bad:**

```
fixed stuff
update
WIP
```

Write the summary in the imperative — "add", not "added" or "adds" — so it
reads as an instruction to the codebase.

---

## 4. Before you commit

Everything below must pass. These are the same gates CI enforces, so running
them locally just saves a round trip.

```bash
npx tsc --noEmit     # types
npm run lint         # eslint
npm test             # unit tests
npm run audit:i18n   # the two message catalogues against each other
npm run build        # production build
```

Those four need nothing running. Three more do, and CI runs them too:

```bash
npm run test:integration   # the order action, against a test database
npm start                  # after the build above
npm run audit:a11y         # axe over 28 pages, both languages
npm run audit:lighthouse   # budgets on four routes
```

Run the audits when you have touched a page a visitor sees. They are
quick to read and they fail with the rule, the element and a link.

---

## 5. Definition of Done

Adapted from §14.4 of the project proposal. A change is not done until:

- [ ] Types, lint and build all pass
- [ ] Verified in **both** English and Nepali
- [ ] Verified at mobile **and** desktop widths
- [ ] Keyboard operable, sensible focus order, adequate contrast — and
      `npm run audit:a11y` clean, which checks the half of that a machine
      can see
- [ ] SEO fields, structured data and both-language metadata present, where the
      change produces a public page
- [ ] No hard-coded user-facing strings — everything goes through the message
      catalogues
- [ ] Nepali copy flagged for review if it has not been checked by a Nepali
      speaker

### Cultural review

Any change touching artwork stories, festival or religious references, or
Nepali copy is **flagged for the artist's review before it is merged**. An
error here is a reputational problem, not a defect in a backlog.

---

## 6. Pull requests

1. Push the branch: `git push -u origin feat/your-branch`
2. Open a PR against `main`
3. Describe **what** changed and **why**; link any relevant proposal section
4. Note anything a reviewer should look at closely
5. Merge once checks pass, then delete the branch

Keep PRs small. A PR that touches forty files is not reviewed, it is waved
through.
