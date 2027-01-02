API compatibility: choose compatible, breaking or internal for API, SDK or backend docs changes

Replace the first line with e.g. `API compatibility: compatible` or
`API compatibility: internal` followed immediately by `Internal rationale: logging only`.
For breaking changes use `API compatibility: breaking` followed by Migration guide,
Consumer notice, Sunset plan and Rollback (each on a separate line with a colon
and details). Keep these fields together above the first blank line. Remove this
guidance and any unused placeholder before submitting.

## Status and scope

Choose one of IMPLEMENTED / PARTIAL / PLANNED. List the affected modules and expected result.

## Verification

- Commands, results and remaining checks
- Migration history, clean installation and upgrade evidence when SQL changes
- Preview and desktop/mobile evidence for UI changes
- Version, build and Hindi/English release notes for Play changes

## Release

List dependencies, rollout checks and rollback steps. Identify required reviews.
Do not include credentials, production records or unredacted logs.

## Governance and security checklist

Mark each line done, or write "N/A" with a reason. Remove lines that do not apply. See `infrastructure/SERVICE-MAP.md` and Rule 28 section B.

- [ ] Service map (`infrastructure/SERVICE-MAP.md`) updated, or no service or platform change
- [ ] Architecture, deployment docs and runbook updated
- [ ] Related rules updated, or "no rule change" with the reason
- [ ] Env/example files hold names only, no secret values
- [ ] No duplicate platform work created (one task, one platform)
- [ ] Director approval recorded for any new production service, Production environment, IAM/WIF, DNS or spend change
- [ ] Old or conflicting statements removed or marked superseded
- [ ] Security review (Rule 28 B gate 1): reviewer, what was checked, result
- [ ] Workflow changes follow Rule 28 B.1 (pinned SHAs, minimal permissions, `id-token: write` only in the deploy job, no secrets on `pull_request`, no expression injection, `persist-credentials: false`)
- [ ] Secret scan green; new `secrets.*` names registered in Rule 24
- [ ] New or changed dependencies and base images reviewed
- [ ] IAM/WIF diff shown before any cloud change
- [ ] Tests pass, AI review passed, unresolved AI comments are zero and CI is green
