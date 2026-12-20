# NASVEN Sovereign Design Architecture (`DESIGN_ARCHITECTURE.md`)

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**Status:** Constitutional UI architecture — read with `rules/00-SAMVIDHAN.md` and
`rules/25-ui-design-system.md`. Token values stay in `frontend/DESIGN.md` (§3) and the
canonical CSS in `frontend/packages/ui/tokens.css`; this file defines *structure*, not
values, so the two can never drift into two competing truths.

> यह NASVEN का sovereign design architecture है। हम किसी vendor की नकल नहीं करते —
> Cloudflare/AWS और Zoho केवल *दिशा* (direction) हैं; हर pattern NASVEN tokens,
> Rule 20 compliance और Devanagari-first copy पर पुनः निर्मित होता है।

---

## 1. Three sovereign shells (तीन शेल)

| Shell | Apps | Direction | Defining traits |
|---|---|---|---|
| **A. Sovereign Portal Shell** | `nasven-site`, `navasanganakah-site`, `yagya-ashram`, `acharypdt-site` | Cloudflare/AWS-clean | 12-col grid, max-width 1120–1200px, left-aligned hero, interactive architecture/feature cards, fast CTA (above fold + repeat at end), hairline section borders |
| **B. Karya-Kshetra Workspace Shell** | `astrology`, `admin`, `account`, `cowork`, `consult`, `client-portal`, `vartalekh` | Zoho Books/CRM discipline | Collapsible left sidebar, top search + `org_id` switcher, data tables, status badges, visible-label forms |
| **C. Shastra & Tech Docs Shell** | `frontend/apps/docs` (`docs.nasven.com`) | Cloudflare Docs | 3-column layout (section nav · content · on-this-page), Ctrl+K search, dark/light, copyable code blocks, API reference from `backend/docs/*.md` |

Every app MUST declare exactly one shell in its `MODULE_GUIDE.md`. A screen that does
not fit its shell is an architecture defect, not a styling choice (Rule 25 §2).

## 2. Single source of truth (`frontend/packages/ui`)

- **`tokens.css`** — the only place semantic color/spacing/radius/type/shadow values
  live (`--background`, `--surface`, `--line`, `--foreground`, `--muted`, `--accent`,
  `--ok`, `--danger`, `--hover`, `--chip-bg`, …; light `:root` + `.dark`).
- **`ui.css`** — shell + primitive styles written *only* with `var(--token)`; zero raw
  hex outside `tokens.css`.
- **React shells/primitives** (`@nasven/ui`) — `SovereignPortalShell`,
  `KaryaKshetraShell`, `DocsPortalShell`, `Button`, `Card`, `StatusBadge`, `Field`,
  `DataTable`. Dependency-free (React only) so adoption never forces a new runtime dep.
- Apps consume `@nasven/ui` by workspace/path alias; until an app is migrated, its own
  `globals.css` MUST mirror `tokens.css` values verbatim (values, not a fork). New work
  in migrated apps imports from `@nasven/ui` — never a fresh local `<button>`/`<table>`.

## 3. Constitutional compliance inside every shell (Rule 20)

- Public/marketing surfaces carry verbatim `GLOBAL_FOOTER_DISCLAIMER` + canonical
  `info@navasanganakah.com` + CIN in the footer (`rules/20-…md` §3.1).
- Every chart/calculator/report output carries `RESEARCH_OUTPUT_NOTICE` directly below
  the output (Rule 20 §3.2). Shared shells/primitives must keep a slot for it; apps must
  not render output cards without it.
- Zero donation/80G, zero physical-goods retail, zero remedy commerce copy (Rule 20 §2).
- Independent product boundaries hold inside shells: e.g. `cowork` never imports
  astrology code/copy/endpoints (`npm run ci:check-cowork-guards`).

## 4. Agent execution protocol (summary — normative text in AGENTS.md / GEMINI.md)

Before any `frontend/` or user-facing `docs/` change, the agent MUST read this file,
`frontend/DESIGN.md`, `rules/25-ui-design-system.md`, and the target app's
`MODULE_GUIDE.md`, and load the `frontend-ui-engineering` skill. After the change it
MUST run lint + typecheck for the touched app, repo guards, and a Playwright visual
check (desktop + mobile) before declaring the work done. Details:
`AGENTS.md` → "Mandatory Frontend Execution Protocol"; `GEMINI.md` → §6.

## 5. Guardrails (automated)

| Guard | Command | Job |
|---|---|---|
| Cowork separation | `npm run ci:check-cowork-guards` | CI `code-quality` (every push/PR) |
| UI SSOT contract | `npm run ci:check-ui-guards` | CI `code-quality` + Husky pre-commit |
| File limits (Rule 12) | `npm run ci:check-limits` | CI `code-quality` |
| Runtime purity | `npm run ci:check-runtime-purity` | CI `code-quality` |
| Frontend topology (Rule 05 §4) | `npx tsx backend/scripts/ci/check-frontend-topology.ts` | CI |
| Visual check | Playwright MCP (`.mcp.json`) | Agent workflow (§4) |

## 6. File-by-file implementation roadmap

| Phase | Files | Status |
|---|---|---|
| 1. Constitution | `DESIGN_ARCHITECTURE.md`, `rules/25-ui-design-system.md`, `rules/00-SAMVIDHAN.md` (index row) | This change |
| 2. SSOT package | `frontend/packages/ui/{package.json,tokens.css,ui.css,src/index.ts,src/shells/*,src/primitives/*,README.md}` | This change |
| 3. Agent protocol | `AGENTS.md`, `GEMINI.md` (§6), `.mcp.json` | This change |
| 4. Guardrails | `backend/scripts/ci/check-ui-guards.ts`, root `package.json` scripts, `.github/workflows/ci.yml`, `.husky/pre-commit` | This change |
| 5. Docs portal | `frontend/apps/docs/**` (Fumadocs over `backend/docs/*.md`), domain auto-map `docs.nasven.com` via `scripts/frontend/hostname-for.sh` default | This change |
| 6. Per-app adoption | One app at a time migrates to `@nasven/ui` shells; each migration is its own PR with Playwright screenshots | Future, per-app PRs |

Adoption order recommendation (Phase 6): `docs` (greenfield) → `cowork` (already
token-based) → `account` → `admin` → marketing sites → `astrology`/`yagya-ashram`
output surfaces (with Rule 20 notices verified per screen).
