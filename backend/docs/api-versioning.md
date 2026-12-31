---
title: API versioning and lifecycle
description: NASVEN Core API compatibility, versioning, deprecation, and documentation rules.
---

# API versioning and lifecycle

**Status:** IMPLEMENTED — current v1 route contract and this policy.

**PARTIAL** — The companion workflow (PR #920) compares registered methods and paths, checks PR classification,
and requires documentation and test changes for declared API changes (Rule 27 §7).
Payload compatibility and deprecation headers still require manual review.

## Current contract

The public Core API major version is **v1**. Routes are mounted under
`/api/v1/*` in `backend/services/core-api/src/index.ts`. Platform endpoints
such as `/health`, `/live`, `/metrics`, and `/.well-known/*` are operational or
discovery endpoints, not versioned product API contracts.

The service root `version: "1.0.0"` field is a service display value, not the API
major version and not the Flutter `pubspec.yaml` version governed by Rule 21.

## Compatibility rules

| Change | Version decision |
| --- | --- |
| New endpoint or new optional field | Stay in the current major; add docs and tests |
| Bug fix with unchanged request/response contract | Stay in the current major |
| Remove/rename an endpoint or field | New major URL, migration guide, deprecation plan |
| Change required fields, types, enums, auth, status codes, or response semantics | New major URL, migration guide, deprecation plan |

If the impact is unclear, stop and ask before editing. Never silently change the
meaning of an existing `/api/v1/*` route.

## Required change workflow

1. Read `rules/00-SAMVIDHAN.md`, `rules/27-api-versioning-and-contracts.md`, the
   module guide, and the relevant module API document.
2. Inspect actual routes and consumers before classifying the change.
3. Start the PR description with `API compatibility: compatible` or `API compatibility: breaking`. For non-contract work (including docs-only corrections), use `API compatibility: internal` followed immediately by `Internal rationale:` and a reason. See Rule 27 §7.
4. Update implementation, tests, SDK/types, frontend consumers, and canonical
   docs in the same focused PR where applicable.
5. For a breaking change, add a migration guide, consumer notice, contract tests,
   deprecation/sunset dates, and rollback steps.
6. Update `backend/docs/<module>.md` and this file in the same PR when the API
   version or lifecycle changes. Update root `README.md` for architectural or
   constitutional changes.

## Deprecation and sunset

Publish the old version's deprecation date, successor URL, migration guide, and
sunset date. During the window, use `Deprecation`, `Sunset`, and
`Link: ...; rel="successor-version"` headers where supported. The default window
is 12 months after public announcement unless the Director approves a shorter
window in writing for a specific PR. Return `410 Gone` only after sunset.

## Documentation contract

Every versioned module document must state its API major version, base URL,
lifecycle status, and migration link when applicable. Canonical API sources are
`backend/docs/*.md`; generated docs-portal content must not be hand-edited.

## Agent checklist

Before reporting an API change complete, an agent must identify the compatibility
class, affected major URL and consumers, updated tests/docs, and deprecation plan
if applicable. If automated enforcement is absent, label it **PARTIAL** and name
the follow-up; never claim that CI enforces a rule that does not exist.

See [Rule 27](../../rules/27-api-versioning-and-contracts.md) for the normative
policy and [the documentation index](./index.md) for module references.

## Registration v2 (PARTIAL rollout)

Only public signup adds a v2 contract. Migrate all consumers using the
registration guide in auth.md. Existing v1 clients keep their current URLs,
payloads and email verification. Registration v1 has no Turnstile enforcement.
Do not claim platform-wide bot protection during coexistence. No sunset is
scheduled. Before retirement inventory and notify web, mobile and integration
owners, publish dates and successor links, allow the Rule 27 notice window,
verify remaining traffic and obtain reviewed approval. Roll back the web
release first if necessary, preserving both service versions and existing users.
