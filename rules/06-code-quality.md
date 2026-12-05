# Rule 06 — Code Quality & Modularity (कोड अनुशासन)

## 1. Rule 12 — Line Limit

1. No TypeScript file in `backend/services/core-api/src` may exceed **250 lines**
   (CI-enforced by `ci:check-limits`). Warnings start at 220.
2. **No exemptions.** AI, observability and event modules obey the same limit — split
   by concern (`*.parser.ts`, `*.compiler.ts`, `*.store.ts`) instead of raising the cap.
3. Frontend apps follow the same limit as stated in their MODULE_GUIDE —
   split into sub-modules (`*parts.tsx`, `*modals.tsx`) before exceeding it.

## 2. Type & Lint Gates

1. `tsc --noEmit` and ESLint must pass before commit; CI enforces both.
2. `any` is allowed only where a true boundary exists (pg rows, middleware
   payloads) and must not leak into public service signatures.

## 3. Module Isolation (मॉड्यूल अलगाव)

1. Each `frontend/apps/<name>` is sovereign: never import across apps; shared
   code belongs in `frontend/packages/`.
2. Backend modules (`backend/services/core-api/src/modules/<x>`) are isolated:
   cross-module access goes through documented services only.
3. A change PR may touch exactly the modules it names — nothing else.

## 4. Documentation Duty

1. New module/app → `MODULE_GUIDE.md` (scope, runtime, Docker service or Cloudflare Worker name, API, deploy flow).
2. New backend endpoint → update the authoritative doc in `backend/docs/`.
3. New rule or changed behavior → update the relevant `rules/*.md` in the SAME PR.
4. Architectural & System Milestones → Whenever architectural laws, new modules, major capabilities, or constitutional rules are added or updated, the developer/AI MUST update the root `README.md` during the exact same turn.
5. **Status labels are mandatory.** Every doc and PR states **IMPLEMENTED** (code + test
   exist), **PARTIAL** or **PLANNED** (design only). Never describe a planned capability as
   shipped — that mistake already happened once with table partitioning.

## 5. Tests

1. New backend feature → integration test under `backend/tests/` (real-DB
   suites run in CI).
2. Fresh-install chain test (schema → migrations → indexes) is part of the
   definition of done for migration changes.
3. Frontend: build must pass; UI changes are verified in the deployed app.
4. **Prefer a no-database suite.** New capabilities (agents, events, compiler, sender) ship
   with a test that runs on the in-memory mock store and is wired into `ci.yml`, so CI
   catches regressions without a live server. DB-specific behaviour still needs the real-DB
   suites.

## 6. Naming & Style

1. kebab-case files, PascalCase components/classes, camelCase functions.
2. Conventional commits (`feat/fix/refactor/chore/docs`) — see rule 01.
3. Hindi/Devanagari allowed in UI copy; code and identifiers stay English.