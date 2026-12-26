# NASVEN Phase 0 — Repository Inventory

**Audit date:** 2026-12-23  
**Audited ref:** `main`  
**Audited commit:** `8154a5952c43fa18f6d4244d58a8a58b223fa7c3`  
**Working branch:** `docs-audit-phase0`  
**Scope:** Read-only GitHub tree and selected governance, documentation, and CI configuration inspection.

> **Dated follow-up (26 December 2026):** Finding P0-001 below records the 23 December inspection only. It is superseded by the dedicated Docs Portal Build, Typecheck & Lint job in the [current CI workflow](../../.github/workflows/ci.yml); the job reported success in [main run 51907005649](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/51907005649) at commit `708eba6156c27a36e6d004a65b9c1a1bfcb6774c`. [Pass 3](phase-0-web-app-evidence.md) traces the later web build wiring. This closes the specific missing-job observation; semantic documentation coverage, operational evidence, and the original inventory counts remain separate, dated work.

## 1. Repository snapshot

- Repository: `NavaSanganakah-Multiventures/nasven-system`
- Visibility: Public
- Default branch: `main`
- Recursive Git tree: **4,828 entries**, not truncated by GitHub.
- Top-level directories: `.github`, `.husky`, `.opencode`, `app`, `backend`, `docs`, `flutter`, `frontend`, `infrastructure`, `lib`, `plan`, `public`, `rules`, `scripts`, `secrets`, `vishtuti-ai`.
- File extension counts from the recursive tree: **1,360 Markdown files**, 619 TypeScript files, 367 TSX files, 242 Dart files, 240 Python files, 118 SQL files, 78 shell scripts.
- The original inventory reported 39 YAML files. Scope and extension split remain unverified. To reproduce the workflow count, list tracked files directly under `.github/workflows/` at the audited commit and count `.yml` and `.yaml` separately before summing them.

This is a large monorepo. File counts are inventory signals, not proof of active modules or shipped capabilities.

## 2. Governance constraints confirmed

- `rules/00-SAMVIDHAN.md` identifies this repository as a single sovereign monorepo.
- `rules/01-branching-and-git.md` forbids direct work on `main`; changes must use a new branch and PR.
- The constitution requires reading the relevant rule files and module `MODULE_GUIDE.md` before code changes.
- The stop-and-inform rule requires no changes where a rule is unclear or conflicting.

The audit branch was created from `main`. No files on `main` were changed.

## 3. Documentation system inventory

- Documentation app: `frontend/apps/docs`.
- Framework dependencies: Fumadocs Core/UI 17 and Fumadocs MDX 16.
- App package declares Next.js 16.5.2, React 19.2.1, and a local `@nasven/ui` dependency.
- `frontend/apps/docs/next.config.ts` copies root `backend/docs/*.md` into generated `frontend/apps/docs/content/docs` at config load; generated content is described as gitignored and not an editing source.
- `frontend/apps/docs/lib/source.ts` loads the generated content collection at `/docs`.
- The documentation governance router is `.opencode/skills/docs-governance/SKILL.md`.
- Its deterministic audit implementation is under `.opencode/skills/docs-governance/scripts/`: `audit-docs.py`, `markdown_links.py`, and `module_audit.py`.

Important distinction: the governance skill explicitly says its audit is read-only and does not prove semantic accuracy. It checks mapped roles, links, ADR indexes, TEST-ID references, and possible orphan docs; semantic code-vs-doc claims require additional inspection.

## 4. CI inventory and preliminary gap

- Main quality workflow: `.github/workflows/ci.yml`.
- Existing jobs include code quality/modularity, frontend-site build, cowork build, database schema integrity, and API integration tests.
- Documentation app is not a dedicated job in the inspected workflow.
- `.github/workflows/link-check.yml` is a weekly/on-demand production sitemap link check for three public sites; it explicitly uses non-blocking failure behavior for third-party outages.
- A passing root CI therefore must not be represented as proof that the Fumadocs app builds or that documentation claims match implementation.

## 5. Preliminary findings (not final verdicts)

| ID | Severity | Finding | Evidence / next verification |
|---|---|---|---|
| P0-001 | High | No dedicated docs-app build/lint job was found in the inspected main CI workflow. | Add a docs-specific CI check only after confirming install/lockfile and build requirements. |
| P0-002 | High | Existing docs-governance audit is deterministic/read-only and does not establish semantic code-doc truth. | Phase 1 must map routes, schemas, env vars, modules and tests to documentation claims. |
| P0-003 | Medium | Root package declares Next.js 15 while docs app declares Next.js 16. | Verify intended workspace boundaries and dependency/lockfile strategy; this may be intentional, not automatically a defect. |
| P0-004 | Medium | Documentation content is mirrored from flat `backend/docs/*.md` into generated docs content. | Inspect current content inventory, metadata, archive/internal visibility and slug collisions. |
| P0-005 | Medium | The sitemap link checker is intentionally non-blocking and checks production sitemap URLs, not local MDX integrity or docs build. | Keep external-link monitoring separate from blocking local docs validation. |

## 6. Current Actions snapshot

At inspection time, the latest root CI run on `main` (created 2026-12-23 09:37:26 UTC) completed successfully. A newer root CI run (created 2026-12-23 09:42:58 UTC) was still in progress. The latest Dependabot update for `postcss-selector-parser` in `frontend/apps/navasanganakah-site` had failed; another grouped dependency update run had succeeded. These are run snapshots, not a complete Dependabot diagnosis.

## 7. Phase 0 completion criteria still outstanding

This initial inventory is not the full Phase 0 deliverable. The next pass must:
1. Enumerate active app/service/module boundaries from manifests and module guides.
2. Enumerate docs by owning module and publication status.
3. Inventory API route declarations, OpenAPI sources, database migrations, env var declarations, and test suites.
4. Check docs slugs/metadata and generated-content collision behavior.
5. Run the existing governance script against a full checkout (not possible through read-only GitHub file fetch alone) and preserve its actual output.
6. Produce a traceable module-to-doc-to-code-to-test matrix before making implementation claims.

**Status:** Phase 0 inventory in progress. No code or documentation implementation has been changed by this audit note.
