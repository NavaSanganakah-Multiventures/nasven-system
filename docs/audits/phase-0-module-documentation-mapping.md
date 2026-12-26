# NASVEN Phase 0 — Module and Documentation Mapping (Pass 2)

**Audit date:** 2026-12-23  
**Baseline:** `main` at `8154a5952c43fa18f6d4244d58a8a58b223fa7c3`  
**Working branch:** `docs-audit-phase0`

> **Dated follow-up (26 December 2026, main `2cb2b9b8673840780eb007c4335d63185a7fda5f`):** Direct recursive Git tree count: 4,868 entries (including directories), 3,614 leaf entries (3,613 blobs and one gitlink), 1,373 Markdown, 635 TS, 367 TSX, 241 Python, 242 Dart, 119 SQL, 24 selected project manifests and 15 exact `MODULE_GUIDE.md` files. All 12 web app roots have guides. The inventory below is preserved as the historical 23 December snapshot; file presence is not semantic validation, an active capability count or operational certification.

## 1. Inventory facts from the recursive Git tree

- 4,828 total tree entries; GitHub reported the tree was not truncated.
- 1,360 `.md` files.
- 619 `.ts` files and 367 `.tsx` files.
- 240 `.py` files.
- 242 `.dart` files.
- 118 `.sql` files.
- 24 package/project manifests matching `package.json`, `pyproject.toml`, `Cargo.toml`, `pubspec.yaml`, or `go.mod`.
- 8 files named exactly `MODULE_GUIDE.md`.

These counts include archived/tooling/vendor-adjacent material unless otherwise classified; they are not counts of active product capabilities.

## 2. Explicit module-guide coverage found

| Boundary | Guide |
|---|---|
| Core API Astrology module | `backend/services/core-api/src/modules/astrology/MODULE_GUIDE.md` |
| Flutter online Astrology | `flutter/astrology-app/MODULE_GUIDE.md` |
| Flutter offline Astrology | `flutter/astrology-offline/MODULE_GUIDE.md` |
| Admin console | `frontend/apps/admin/MODULE_GUIDE.md` |
| Astrology web app | `frontend/apps/astrology/MODULE_GUIDE.md` |
| NASVEN public site | `frontend/apps/nasven-site/MODULE_GUIDE.md` |
| Navasanganakah public site | `frontend/apps/navasanganakah-site/MODULE_GUIDE.md` |
| Yagya Ashram app | `frontend/apps/yagya-ashram/MODULE_GUIDE.md` |

**Coverage gap to investigate:** the tree contains additional frontend apps and backend service areas without an exact `MODULE_GUIDE.md` at their app root. Absence of that filename is not automatically a defect: shared governance documents may cover a boundary, and the repository constitution must be followed before adding guides.

## 3. Frontend application manifests found

- `frontend/apps/account/package.json`
- `frontend/apps/acharypdt-site/package.json`
- `frontend/apps/admin/package.json`
- `frontend/apps/astrology/package.json`
- `frontend/apps/client-portal/package.json`
- `frontend/apps/consult/package.json`
- `frontend/apps/cowork/package.json`
- `frontend/apps/docs/package.json`
- `frontend/apps/nasven-site/package.json`
- `frontend/apps/navasanganakah-site/package.json`
- `frontend/apps/vartalekh/package.json`
- `frontend/apps/yagya-ashram/package.json`

Shared frontend packages include `frontend/packages/sdk`, `frontend/packages/types`, and `frontend/packages/ui`. Flutter manifests exist for `astrology-app` and `astrology-offline`.

## 4. Documentation app facts confirmed

- `frontend/apps/docs/package.json` exposes `dev`, `build`, `start`, and `lint` scripts.
- Its declared Next.js version is `^16.5.2`; Fumadocs Core/UI are `^17.0.1`; Fumadocs MDX is `^16.1.4`.
- Root `package.json` declares Next.js `^15.5.29`.
- The docs app is not listed as a dedicated build/lint job in the inspected `.github/workflows/ci.yml`.

The root-versus-app Next.js version difference may be intentional because these are separate app manifests. It is a workspace/tooling consistency question, not yet a confirmed defect.

## 5. Specific documentation governance observations

1. The core API Astrology guide documents route prefixes, authentication modes, quotas, database naming, migration reference, and quality gates. These are high-value candidates for automated route/schema/test evidence checks.
2. The online Astrology Flutter guide declares phases 1 through 5 and marks phase 1 as done. Phase status needs corroboration against actual screens, tests, release config, and CI before it can be treated as delivery status.
3. The offline Astrology guide makes strong claims including v1 implemented, nine milestones tested, sync hidden, no INTERNET permission, and PDF/print report support. Each is a testable claim, but this inventory has not yet verified every referenced file, test result, or release manifest.
4. The Admin guide describes some retired functionality and explicitly says its tables were dropped and retained history is archived. Publication status and archive navigation need checking so retired material is not presented as current capability.
5. Several guides contain route, port, deployment, security, and third-party-service claims. These should become structured evidence checks rather than relying on prose-only review.

## 6. Phase 0 mapping work still required

The next inventory pass should map each application/service to:
- owning team or maintainer (where recorded);
- runtime entrypoint and deployment target;
- public/internal/archived documentation sources;
- route and schema contracts;
- test suites and CI jobs;
- lifecycle state (active, planned, deprecated, retired);
- dependencies and cross-module boundaries.

Only after this map is complete should the audit declare documentation coverage percentages or feature-phase completion.

## 7. Phase 1 preparation — proposed deterministic checks

- Route inventory from Hono/Next route declarations versus API docs/OpenAPI specs.
- Environment variable declarations and runtime reads versus configuration docs.
- SQL migration/table inventory versus database docs and schema verifier.
- Package scripts and app manifests versus build/run/deploy instructions.
- Test file and test-ID references versus claims of verified/implemented status.
- Internal/archived markers versus the docs app's generated content and navigation metadata.

No semantic feature claim should be automatically marked correct solely because a matching filename or symbol exists. Evidence must include implementation path and, where applicable, a test or runtime contract.

**Status:** inventory pass 2 committed; Phase 0 remains in progress. No application source, runtime configuration, or production code has been modified.

**Follow-up (24 December 2026):** [Pass 3 — web boundary and documentation evidence](phase-0-web-app-evidence.md) uses a later exact baseline, lists the 12 web manifests and checks the current dedicated Docs CI job and affected frontend selector. It does not amend the historical inventory or certify complete Phase 0.
