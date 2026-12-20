# Rule 25 — UI Design System & Sovereign Frontend Architecture

**Numbering note:** 21 is already `21-release-notes-and-changelogs.md` and 24 is
`24-github-actions-secrets-mandatory.md`; this rule takes the next free constitutional
number, **25**, so no existing reference breaks. (Architecture summary:
`DESIGN_ARCHITECTURE.md`; token values: `frontend/DESIGN.md` §3 +
`frontend/packages/ui/tokens.css`.)

---

## 1. Single source of truth

1. Shared UI lives in **`frontend/packages/ui`** (`@nasven/ui`): `tokens.css`,
   `ui.css`, and the React shells/primitives. No app may fork these values into a
   private palette.
2. **Semantic tokens only.** Components reference `var(--surface)`, `var(--line)`,
   `var(--accent)`, … — never raw hex, never theme-specific literals. Raw hex is
   legal in exactly one place per app migration path: `tokens.css` (and, pre-migration,
   an app `globals.css` that mirrors `tokens.css` verbatim).
3. New interactive elements (button, input, table, dialog, badge, sidebar item) are
   imported from `@nasven/ui` in migrated apps. Writing a fresh local `<button>` or
   `<table>` styled ad-hoc is a Rule 25 violation.
4. No new styling dependency (framer-motion, styled-components, …) without a written
   reason recorded in the PR. The sovereign stack is Tailwind v4 + tokens + lucide/SVG.

## 2. The three shells (normative)

1. **Sovereign Portal Shell** — `nasven-site`, `navasanganakah-site`, `yagya-ashram`,
   `acharypdt-site`: clean grid, explicit typography, interactive architecture cards
   with real labels, fast CTA. Full-screen gradient soup and stock card grids banned.
2. **Karya-Kshetra Workspace Shell** — `astrology`, `admin`, `account`, `cowork`,
   `consult`, `client-portal`, `vartalekh`: collapsible left sidebar, top search,
   `org_id` workspace switcher, data tables (sticky header, `aria-sort`, skeleton,
   empty/error states), status badges (never color-only), visible-label forms.
3. **Shastra & Tech Docs Shell** — `frontend/apps/docs`: 3-column docs layout,
   Ctrl+K search, dark/light, copyable code. Content source is `backend/docs/*.md`;
   docs copy is never hand-forked into the app.

Each app declares its shell in `MODULE_GUIDE.md`. Cross-shell borrowings (portal hero
inside a workspace) need a PR justification.

## 3. Rule 20 non-negotiables inside UI

1. Verbatim `GLOBAL_FOOTER_DISCLAIMER` + canonical email/CIN on every public footer.
2. `RESEARCH_OUTPUT_NOTICE` directly below every chart/calculator/report output.
3. No donation/80G flows, no physical-goods retail, no remedy commerce (Rule 20 §2).
4. Product isolation (e.g. cowork ≠ astrology code/copy/endpoints) is a UI rule too and
   stays CI-enforced (`ci:check-cowork-guards`).

## 4. Mandatory agent workflow (frontend execution protocol)

Before editing `frontend/` or user-facing `docs/`, the agent MUST:

1. Read `DESIGN_ARCHITECTURE.md`, `frontend/DESIGN.md`,
   `rules/25-ui-design-system.md`, the target app's `MODULE_GUIDE.md`, and any
   existing `@nasven/ui` component it intends to reuse.
2. Load `frontend-ui-engineering` (and `impeccable`/`oil-ui` for polish/redesign,
   `shadcn`/`oh-my-design` for component/token work) from `.opencode/skills/`.

After editing, the agent MUST (work is not "done" until all pass):

3. Run the touched app's `npx tsc --noEmit` and `npm run lint` (plus `npm run build`
   for app-level changes), fix every error it introduced.
4. Run repo guards: `npm run ci:check-ui-guards`, `npm run ci:check-cowork-guards`,
   `npm run test:cowork`, `npm run build:node`, `npm run ci:check-limits`,
   `npm run ci:check-runtime-purity`, frontend topology check.
5. Visually verify with Playwright MCP (`.mcp.json`): desktop + mobile screenshots,
   keyboard/focus pass, no console errors, responsive 320/768/1024/1440px.

## 5. Accessibility & performance baseline (WCAG 2.2 AA)

Contrast ≥4.5:1 text / ≥3:1 large & UI; skip-link + `<main id="main-content">` in every
layout; `aria-live` for async/status, `role="alert"` for errors, `aria-current="page"`
on active nav; focus-visible ring everywhere; ≥44px primary targets; reduced-motion
respected; explicit image sizes (no layout shift). Detail: `frontend/DESIGN.md` §6–7.

## 6. Enforcement

- `npm run ci:check-ui-guards` (CI `code-quality`, every push/PR): architecture docs
  exist, `@nasven/ui` SSOT complete (tokens + 3 shells + primitives), SAMVIDHAN index
  row present, agent-protocol sections present in `AGENTS.md`/`GEMINI.md`, and no raw
  hex in `@nasven/ui` sources or the docs app.
- Husky pre-commit (`.husky/pre-commit`): UI + cowork guards run locally before commit.
- Topology (Rule 05 §4) unchanged: every app is a Cloudflare Worker via OpenNext;
  `frontend/apps/docs` follows the same path (`docs.nasven.com`).

## 7. Amendment

Changing token values happens in `tokens.css` + `frontend/DESIGN.md` §3 together.
Changing shell definitions happens here + `DESIGN_ARCHITECTURE.md` together. Either
change without its pair is a violation, caught by `ci:check-ui-guards` review.
