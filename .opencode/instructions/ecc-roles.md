# ECC Role Routing (Nasven)

हार्ड rules पहले: `AGENTS.md` (देवनागरी हिंदी, scope: `frontend/apps/astrology` + `backend/services/core-api/src/modules/astrology`, Flutter release से पहले `pubspec.yaml` version bump) हमेशा उससे ऊपर है। कोई ECC agent/skill/command इन rules को override न करे।

## कब किस agent को लगाएँ (role-based)

- **Plan / architecture पहले**: बड़ा feature या refactor → `planner`; system design/trade-off → global `architect` (user का custom agent) + ECC `ecc-architect`/`code-architect`।
- **Frontend UI / docs बदलाव से पहले (अनिवार्य)**: `frontend/DESIGN.md` पढ़ें + `frontend-ui-engineering` skill load करें; visual polish के लिए `impeccable`/`oil-ui`, tokens/components के लिए `shadcn`/`oh-my-design` (references `oh-my-design/references/`); accessibility के लिए `frontend-a11y` + `a11y-architect`।
- **Code लिखते समय**: feature/fix में पहले `tdd-guide` से tests; stack अनुसार skills load करें — frontend: `frontend-patterns`, `react-patterns`, `typescript-patterns`; backend API: `backend-patterns`, `api-design`; Postgres query/schema: `postgres-patterns`, `database-migrations`; Flutter: `dart-flutter-patterns`, `flutter-dart-code-review`।
- **Code के बाद (ज़रूर)**: `code-reviewer`; stack-specific — React: `react-reviewer`, Flutter: `flutter-reviewer`, Python (heavy-worker): `python-reviewer`, TS types: `typescript-reviewer`/`type-design-analyzer`।
- **Security**: auth/payment/user-input छूने पर `security-reviewer` + skill `security-review`।
- **Build error**: `build-error-resolver` (TS), `react-build-resolver` (Next/React), `dart-build-resolver` (Flutter) — minimal diff only।
- **Tests/E2E**: `e2e-runner` + skill `e2e-testing`; coverage gap → `pr-test-analyzer`।
- **Performance**: `performance-optimizer` + `react-performance` (frontend)।
- **Cleanup**: `code-simplifier` / `refactor-cleaner` (dead code); comments → `comment-analyzer`; commit message → `commit-reviewer`।
- **Docs**: `doc-updater` (codemaps/docs); library docs चाहिए → `docs-lookup`।
- **Public site scan**: `seo-specialist` + skill `seo`; accessibility → `a11y-architect` + `frontend-a11y`।
- **Silent failure / swallowed errors**: `silent-failure-hunter`।
- **Multi-agent बड़े काम**: `chief-of-staff` (coordination) या `loop-operator` (autonomous loop); quality check → `agent-evaluator` + skill `eval-harness`।

## Skills + Agents (सभी active)

सभी **328 ECC skills** `.opencode/skills/` में और सभी **72 ECC agents** `.opencode/agents/` में active हैं (`ecc-architect` = ECC `architect`, global custom `architect` से collision बचाने के लिए rename)। Verbatim reference copy `.opencode/ecc-archive/` में भी रखी है। Re-sync: `node .opencode/tools/import-ecc.mjs`। Skill body में दिए Claude-specific references (`.claude/`, hooks) को Nasven context में `.opencode/` समझें।

## Commands

`/plan` `/tdd` `/code-review` `/security` `/build-fix` `/e2e` `/refactor-clean` `/verify` `/quality-gate` `/orchestrate` `/flutter-review` `/flutter-build` `/flutter-test` `/react-review` `/react-build` `/react-test` `/python-review` `/review-pr` — detail `docs/ecc/ROLES.md` में।
