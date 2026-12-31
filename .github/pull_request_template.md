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
