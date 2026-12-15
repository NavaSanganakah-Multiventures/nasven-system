# ECC Roles — Nasven में role-based agents/skills

Source: [affaan-m/ecc](https://github.com/affaan-m/ecc) v2.2.3 (commit `4adeee6`, MIT).
पूरी जानकारी: `.opencode/ecc-archive/SOURCE.md`. Re-import: `node .opencode/tools/import-ecc.mjs <ecc-clone-path>`

> **पहले `AGENTS.md`**: ECC कोई भी agent/skill Nasven के project rules
> (Hindi communication, scope `frontend/apps/astrology` + `backend/.../astrology`,
> Flutter version-bump rule) को override नहीं करता।

## Setup एक नज़र में

| चीज़ | Count | जगह | Status |
|---|---|---|---|
| ECC skills (पूरी) | 328 | `.opencode/skills/` + `.opencode/ecc-archive/skills/` (verbatim ref) | **सभी active** |
| ECC agents (पूरे) | 72 | `.opencode/agents/` + `.opencode/ecc-archive/agents/` (verbatim ref) | **सभी active** (`mode: subagent`) |
| Commands | 27 | `.opencode/commands/` | `/plan`, `/tdd`, … |

## Agents — कब किसको लगाएँ

सभी ECC agents `subagent` mode में हैं (parent session से background में चलते हैं)।
Read-only reviewers को `edit` deny + सिर्फ़ read-only `git` shell मिला है;
implementation agents (`tdd-guide`, resolvers, `doc-updater`, …) को edit/shell allow है
(`git push` पर `ask`)।

| Role / काम | Agent | साथ में skill/command |
|---|---|---|
| बड़ा feature plan | `planner` | `/plan`, skill `codebase-onboarding` |
| System design / trade-off | global `architect` (user का) + `ecc-architect` + `code-architect` | skill `architecture-decision-records` |
| Codebase खोज/dhunda | `code-explorer` | skill `repo-scan`, `search-first` |
| Feature/fix (tests first) | `tdd-guide` | `/tdd`, skill `tdd-workflow` |
| Code review (har change ke baad) | `code-reviewer` | `/code-review`, skill `coding-standards` |
| React/Next review | `react-reviewer` | `/react-review`, skills `react-patterns`, `frontend-patterns` |
| TypeScript types | `typescript-reviewer`, `type-design-analyzer` | skill `typescript-patterns` |
| Flutter/Dart review | `flutter-reviewer` | `/flutter-review`, skills `dart-flutter-patterns`, `flutter-dart-code-review` |
| Python review (heavy-worker) | `python-reviewer` | `/python-review`, skills `python-patterns`, `python-testing` |
| Database (Postgres) | `database-reviewer` | skills `postgres-patterns`, `database-migrations` |
| Security review | `security-reviewer` | `/security`, skill `security-review` |
| Silent failures | `silent-failure-hunter` | — |
| Build error fix | `build-error-resolver` / `react-build-resolver` / `dart-build-resolver` | `/build-fix`, `/react-build`, `/flutter-build` |
| E2E / coverage | `e2e-runner`, `pr-test-analyzer` | `/e2e`, `/test-coverage`, skill `e2e-testing` |
| Performance | `performance-optimizer` | skill `react-performance` |
| Accessibility | `a11y-architect` | skill `frontend-a11y` |
| SEO (public site) | `seo-specialist` | skill `seo` |
| Refactor / cleanup | `code-simplifier`, `refactor-cleaner` | `/refactor-clean` |
| Comments / commit msg | `comment-analyzer`, `commit-reviewer` | skill `git-workflow` |
| Documentation / codemap | `doc-updater` | `/update-docs`, `/update-codemaps` |
| Library docs lookup | `docs-lookup` | skill `documentation-lookup` |
| Multi-agent orchestration | `chief-of-staff`, `loop-operator` | `/orchestrate` |
| Quality audit | `agent-evaluator`, `harness-optimizer` | `/eval`, `/verify`, `/quality-gate`, skills `eval-harness`, `verification-loop` |

Existing global agents (`build`, `plan`, `architect`, `vision`, `researcher`, `arya`)
जैसे के तैसे रहते हैं — ECC `architect` को collision से बचाने के लिए
`ecc-architect` नाम से import किया गया है (72/72 ECC agents active)।

## Active skills (सभी 328)

सभी ECC skills `.opencode/skills/<id>/SKILL.md` में active हैं — पूरी list
`Get-ChildItem .opencode\skills -Directory` से मिलेगी। Nasven के लिए खास relevant:
`frontend-patterns`, `react-patterns`, `react-performance`, `typescript-patterns`,
`backend-patterns`, `api-design`, `postgres-patterns`, `database-migrations`,
`dart-flutter-patterns`, `flutter-dart-code-review`, `tdd-workflow`, `security-review`,
`e2e-testing`, `seo`, `i18n-sync` — बाक़ी (go/rust/java/kubernetes/healthcare आदि)
भी available हैं, ज़रूरत पड़ने पर `@skill-id` से load हो जाएँगी।

## Commands (27)

`/plan` `/tdd` `/code-review` `/security` `/security-scan` `/build-fix` `/e2e` `/test-coverage`
`/refactor-clean` `/verify` `/quality-gate` `/eval` `/harness-audit` `/orchestrate`
`/update-docs` `/update-codemaps` `/checkpoint` `/learn` `/skill-create`
`/flutter-review` `/flutter-build` `/flutter-test` `/react-review` `/react-build` `/react-test`
`/python-review` `/review-pr`

## कैसे use करें (examples)

```text
planner agent से astrology consultation flow का implementation plan बनाओ   → planner subagent चलेगा
code-reviewer से पिछले changes review करो                                    → read-only review
@react-performance skill load करके homepage के re-renders optimize करो       → skill + build agent
/flutter-review करके flutter/astrology-app के changes check करो              → flutter-reviewer
```

या सीधा prompt में बोलें: *"tdd-guide को लगाओ, फिर code-reviewer से review करवाओ"* —
parent agent role के हिसाब से सही subagent launch करेगा।
