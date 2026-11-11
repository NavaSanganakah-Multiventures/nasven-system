# Client Portal — Module Guide & API

**Module:** `backend/services/core-api/src/modules/portal/`
**Rules:** `rules/16-client-portal.md` (placement, client-owned exception, credential custody), Rule 04, 07, 10, 15
**Blueprint:** `NASVEN-ARCH-PORTAL-v2.0` (Director-approved, 11 November 2026)
**Mounted at:** `/api/v1/portal`
**Access:** authenticated Superadmin only (`authMiddleware` + `superAdminOnlyMiddleware`)

> Status: **PARTIAL — Phase 1a/1b implemented** (connection vault + GitHub App connector).
> Phase 2 (projects, runs, audit log), Phase 3 (deploy/migrate/backup jobs), Phase 4
> (integration hub, `portal.*` AI tools) and Phase 5 (admin UI) are **PLANNED**.

---

## 1. What exists today (IMPLEMENTED)

| File | Responsibility |
| ---- | -------------- |
| `portal.types.ts` | Provider union, row/public shapes, `toPublicConnection()` — the only response-safe projection |
| `portal.crypto.service.ts` | AES-256-GCM encrypt/decrypt, per-row IV, `key_version` rotation, response-safe description |
| `portal.connections.service.ts` | Vault CRUD: list, get, connect/upsert, reveal (internal), markVerified, revoke (shredding) |
| `portal.github.service.ts` | GitHub App: installation verification, on-demand 1-hour installation tokens, app fingerprint |
| `portal.connections.controller.ts` | HTTP handlers; never returns a credential |
| `portal.routes.ts` | Route table + superadmin guard |

**Table:** `portal_connections` (migration `0042_portal_connections.sql`, mirrored in `schema.sql`).

## 2. API

All routes take the client organization as `?orgId=<uuid>` (query) or in the body — never
from a model or a header. Every response is `{ success, data }`; errors are
`{ success: false, error: { code, message } }`.

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/connections?orgId=` | List a client's connections (max 100, newest first) |
| GET | `/connections/:provider?orgId=` | One connection's status, scopes and expiry |
| POST | `/connections` | Create/replace a connection `{ orgId, provider, secret, externalId?, scopes? }` |
| POST | `/connections/:provider/verify?orgId=` | GitHub: confirm the installation belongs to our App |
| DELETE | `/connections/:provider?orgId=` | Revoke: ciphertext overwritten, status `REVOKED` |

**Providers:** `github`, `cloudflare`, `whatsapp`, `razorpay`.

**GitHub specifics:** `externalId` must be the numeric `installation_id`; no personal access
token is ever accepted or stored. Access tokens are minted per call with a 1-hour TTL and are
never persisted, cached, logged or returned.

## 3. Credential custody

- Master key `PORTAL_ENCRYPTION_KEY` (`openssl rand -hex 32`) lives only in the root-owned VPS
  `.env` (chmod 600). Production refuses to start without it.
- Each row stores `secret_ciphertext` (tag ‖ payload, base64), `secret_iv` (12 bytes) and
  `key_version`.
- Rotation: set `PORTAL_ENCRYPTION_KEY_PREVIOUS` to the old key, set
  `PORTAL_ENCRYPTION_KEY_VERSION` to the new generation, deploy, then reconnect or re-save each
  credential. Old rows stay readable during the window; a gap throws instead of guessing.
- A missing key generation for a stored row is a loud error, never a silent `null`.

## 4. Tests

`npx tsx backend/tests/test-portal-connections-vault.ts` (also `npm run test:portal-vault`,
wired into `ci.yml`): 26 assertions, no database — round-trip, per-row IV, tamper rejection,
empty-secret refusal, rotation across generations, rotation-gap refusal, response shape, and the
migration/schema laws.

## 5. Environment variables

| Variable | Purpose |
| -------- | ------- |
| `PORTAL_ENCRYPTION_KEY` | AES-256-GCM master key (hex, 64 chars). Required in production. |
| `PORTAL_ENCRYPTION_KEY_PREVIOUS` | Previous generation, read-only, only during a rotation |
| `PORTAL_ENCRYPTION_KEY_VERSION` | Current generation (integer, default 1, must increase) |
| `GITHUB_APP_ID` | Our GitHub App's numeric id |
| `GITHUB_APP_PRIVATE_KEY` | App private key (PEM; `\n` escapes accepted) |

## 6. Next (PLANNED)

1. **Phase 2** — `0043_portal_projects_and_runs.sql`: `portal_projects`, `portal_runs`,
   `portal_audit_log`; one-job project creation for Cloudflare Pages and VPS targets.
2. **Phase 3** — deploy/migrate/backup endpoints writing `portal_runs`; nightly backup per
   Rule 11; Python heavy worker for long jobs (Rule 10 §3).
3. **Phase 4** — Cloudflare/Razorpay/WhatsApp adapters and the `portal.*` AI Staff tools in
   `policy.catalog.ts` (write = `APPROVE` + dry-run; `portal.offboard_client` human-only).
4. **Phase 5** — `frontend/apps/admin/src/app/portal/` console.
