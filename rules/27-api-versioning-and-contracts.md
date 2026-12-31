# Rule 27 — API Versioning & Contract Governance

**Status:** IMPLEMENTED (policy and documentation) · PARTIAL (automated enforcement)

This rule governs every public Core API contract in `nasven-system`. It does not
change the Flutter release-version rule (Rule 21) or the service root's display
version. Archived rules and third-party API versions are outside this rule's
internal URL versioning scope.

## 1. Current version and scope

1. The current public Core API major version is **v1**, mounted under
   `/api/v1/*` in `backend/services/core-api/src/index.ts`.
2. `/health`, `/live`, `/metrics`, and `/.well-known/*` are platform discovery or
   operational endpoints, not versioned product API contracts.
3. Every versioned module document in `backend/docs/` must declare its API
   major version, base URL, lifecycle status, and migration link when one exists.

## 2. Versioning law

1. The URL major version is the compatibility boundary: `/api/v1/*` and
   `/api/v2/*` are different contracts.
2. A change inside an existing major version must be backward compatible for
   existing consumers. Additive optional fields and new endpoints are allowed;
   removing, renaming, retyping, or changing required semantics is not.
3. A breaking contract change requires a new major URL (`/api/v2/*`), a migration
   guide, and an explicit deprecation/sunset plan for the old major.
4. Never silently rewrite an existing `/api/v1/*` contract to mean a new version.
   Never change only documentation to imply that a code contract changed.
5. Additive changes remain in the current major and must not require consumers
   to migrate merely because a new optional field was added.

## 3. Compatibility classification

| Change | Classification | Required action |
| --- | --- | --- |
| New endpoint | Compatible | Keep current major; document and test |
| New optional request/response field | Compatible | Keep current major; document and test |
| Bug fix with unchanged contract | Compatible | Keep current major; document behavior and test |
| Remove or rename an endpoint/field | Breaking | New major + migration + deprecation plan |
| Change a required field, type, enum, auth requirement, or status code | Breaking | New major + migration + deprecation plan |
| Change pagination, webhook payload, or response semantics | Breaking when consumers depend on it | New major + migration + deprecation plan |

When classification is unclear, stop and ask the Director; do not guess.

## 4. Mandatory API change workflow

Before editing an endpoint, route, controller, data model, SDK type, or webhook:

1. Read `rules/00-SAMVIDHAN.md`, this rule, the target module guide, and the
   relevant `backend/docs/<module>.md` file.
2. Inspect the actual route mounting and consumers; do not rely on documentation
   alone.
3. Record the compatibility classification in the PR description.
4. Update implementation, tests, SDK/types, frontend consumers, and canonical
   documentation in the same focused PR where applicable.
5. Update `backend/docs/<module>.md` and `backend/docs/api-versioning.md` when
   the version or lifecycle changes. Root `README.md` must also be updated for
   architectural or constitutional changes (Rule 06).
6. A breaking change must include contract tests, a migration guide, consumer
   notice, and rollback instructions.

## 5. Deprecation and sunset

1. Before removing an old major, publish its deprecation date, successor URL,
   migration guide, and sunset date in the canonical API documentation.
2. During the deprecation window, send `Deprecation` and `Sunset` HTTP headers
   and a `Link` header with `rel="successor-version"` where supported.
3. The default deprecation window is **12 months** after public announcement,
   unless the Director approves a shorter window in writing for a specific PR.
4. Return `410 Gone` only after the announced sunset; before sunset, keep the old
   contract operational and observable.
5. Security emergencies may require immediate action, but must be documented and
   approved through the same branch/PR process; they must not be silent.

## 6. Agent enforcement checklist

An AI agent must not call an API change complete until it can answer:

- Is this compatible or breaking? Why?
- Which major URL and consumers are affected?
- Were code, tests, SDK/types, docs, and release notes updated together?
- If old consumers remain, what are the deprecation and sunset dates?
- What automated check proves the contract will not drift? If none exists, mark
  enforcement **PARTIAL** and identify the follow-up instead of claiming CI coverage.

## 7. Pull request gate (PARTIAL)

The companion workflow (PR #920) compares registered Hono methods and paths on the
target and merge commits using the candidate dependencies. It rejects removed
versioned routes and new unversioned product routes. Major retirement still
requires a separately reviewed policy update. For Core API source, backend docs or SDK/type
changes put one classification on the first line of the PR body. Place required fields immediately below it without blank lines or Markdown formatting:

- `API compatibility: compatible` for additive changes.
- `API compatibility: breaking` for a new higher major alongside existing routes.
  Update backend/docs/api-versioning.md and add separate nonempty lines starting
  with `Migration guide:`, `Consumer notice:`, `Sunset plan:` and `Rollback:`.
- `API compatibility: internal` only for non-contract changes with unchanged
  routes. Add an `Internal rationale:` line for reviewers.

Docs-only edits require internal with a rationale. Compatible SDK-only changes require package Markdown and a .test or .spec file under frontend/packages/sdk or types. All other non-internal changes in scope require a changed module Markdown file under backend/docs and
a JS/TS test file under backend/tests. Reviewers must verify classification,
file relevance, actual test execution, payload semantics and lifecycle headers.
File presence alone cannot establish compatibility. Configure the contract job
as required in branch protection to block merges.
