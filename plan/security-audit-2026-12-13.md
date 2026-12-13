# Security Audit — 2026-12-13

**Method:** Cloudflare `security-audit-skill` (https://github.com/cloudflare/security-audit-skill):
recon → threat model → per-area deep review (6 parallel agents: skill/research,
backend recon, frontend+infra recon, backend deep audit, frontend/infra deep
audit, architect/rules) → parent validation of every HIGH/MEDIUM with concrete
`file:line` evidence. Severity per skill anchors; deployment-dependent items are
listed as **Needs Validation (NV)** without severity.
**Baseline:** `main` @ `1233f7b`. Scope: `backend/services/core-api`,
`heavy-worker`, `frontend/apps/*`, `frontend/packages`, `.github/workflows`,
`infrastructure/**`, root Docker/compose. `flutter/astrology-offline` excluded
(repo rule). No live/production probing; no secret values reproduced.

## Confirmed findings — FIXED in this PR (`fix/security-audit-hardening-2026-12-13`)

| Sev | Finding | Fix |
|---|---|---|
| High | Yagya sankalp token enumerable (~900k space: `YA-{year}-{100000+ rand%900000}`), public endpoint returned full PII row — `modules/yagya/yagya.service.ts` | 128-bit random suffix (`YA-{year}-{32 hex}`, fits `token VARCHAR(64)`; old tokens still match by exact lookup) + explicit column list excluding internal ids |
| High | Vartalekh JSON-LD stored XSS: user-controlled `</script>` breakout via unescaped `JSON.stringify` in `dangerouslySetInnerHTML` — `vartalekh/app/[username]/[category]/[slug]/page.tsx`, `app/author/[id]/page.tsx` | `.replace(/</g, '\\u003c')` on all JSON-LD sinks (also astrology layout/SeoFaq for pattern consistency) |
| Medium | Worker callback trusted worker-supplied `is_public` flag (defaulted **public**) — private files could be registered public — `modules/jobs/jobs.controller.ts` | Visibility derived server-side from storage-key zone; default private |
| Medium | No global body-size limit: unauthenticated memory exhaustion (webhook `c.req.text()` unbounded; upload size-checked after buffering) — `src/index.ts` | Global Hono `bodyLimit` (10 MB default, 30 MB for `/api/v1/storage/*`) before handlers |
| Medium | Admin middleware IP guard: trusted client-supplied `x-real-ip`/`x-forwarded-for`, `'127.0.0.1'` fallback granted always-allowed loopback, rescue key via `?admin_rescue_key=` query param (logs/history leak) with non-constant-time compare, client IP reflected unescaped into 403 HTML — `frontend/apps/admin/middleware.ts` | `cf-connecting-ip` (edge-authoritative) or `request.ip` only; unknown IP fails closed; header-only rescue key with constant-time compare; no IP reflection in 403 bodies |
| Medium | Backslash/control-char open-redirect bypass in `safeNext` (9 copies: astrology/vartalekh/consult oidc, api-client, callbacks, login) — `/\evil.com` resolves cross-origin | Reject `\\` and control chars in every copy |
| Medium | Consult `meeting_link` rendered as href without scheme validation (`javascript:` execution in consult origin) — `consult/app/appointments/page.tsx`, `components/portal/AppointmentInbox.tsx` | https-only validation (same pattern as astrology `MyConsultationsSection`) |
| Low | Hardcoded CI credentials in tracked files: Postgres password (15×) + fixture admin password (workflow + 4 test files) broken Rule 19 | Moved to GitHub secrets `CI_PG_PASSWORD` / `CI_ADMIN_PASSWORD` (created 2026-12-13); tests read `CI_ADMIN_PASSWORD` env |
| Low | `nasven-site` + `yagya-ashram` sent no security headers (no nosniff/XFO/HSTS/referrer) | Baseline `headers()` + `poweredByHeader: false` matching account/admin |
| Low | Dead non-HttpOnly SSO cookie helper (`core/security/sso-cookie.ts`, no importers) ready to be copy-pasted into a live path | Deleted file |
| Low | `/metrics` handler read `process.env` directly (Rule 18 grandfathered) | `METRICS_TOKEN` via `core/config/env.ts` getter; baseline entry removed (19 grandfathered remain) |
| Low | `gitleaks.toml` missing NASVEN critical secret names (JWT, admin emergency key, tunnel token, backup passphrase, SMTP pass, OIDC key…) — the hardcoded CI passwords were exactly such a miss | Added `nasven-critical-secret` rule |
| Low | `.env.example`: dead `POSTGRES_PASSWORD` var, wildcard CORS example, missing admin/backup/Cloudflare vars | Corrected names, explicit origins, added empty vars |
| Low | 4 workflows had no `permissions:` block (default token scope): `ci.yml`, `cloudflare-inspect.yml`, `deploy-acharypdt-worker.yml`, `vps-diagnose.yml` | Top-level `permissions: contents: read` |

## Confirmed findings — OPEN (phased fix plan, not in this PR)

| Sev | Finding | Location | Planned direction |
|---|---|---|---|
| Medium | Refresh tokens never rotate; sliding 2h expiry renewed forever; no reuse detection; OAuth refresh not bound to client | `auth.service.ts`, `org-resolution.helper.ts`, `oauth-token.service.ts` | Atomic rotation + family revoke on reuse, absolute max lifetime, bind OAuth session to `client_id` |
| Medium | Access+refresh tokens in `localStorage` in all product apps incl. superadmin admin app (any XSS = takeover incl. 30-day refresh) | `frontend/apps/*/lib/*` (account cookie flow is the exception) | Migrate to HttpOnly Secure SameSite cookie session (BFF/token endpoint); access token memory-only. **Phased per app.** |
| Medium | Unauthenticated `/live`-adjacent issue inverted: OAuth authorize issues code on GET via silent refresh-cookie identification — no consent step (login-CSRF class) | `auth/oauth.controller.ts` | Consent screen for unapproved client/scope; state-changing issuance on POST |
| Medium | Authenticated heavy-job dispatch abuse: any user, any `jobType`/payload, unbounded worker queue, PDFs written to disk without cleanup | `jobs/*`, `heavy-worker/app/main.py`, `tasks/pdf_tasks.py` | jobType allowlist + role check, per-org quota, bounded concurrency, payload cap, output cleanup |
| Medium | AI cost amplification: client-controlled `model`/`systemInstruction`/`maxTokens` unclamped; fallback chain tries multiple paid providers per request | `ai/ai.controller.ts`, `ai.orchestrator.ts`, adapters | Server-side prompt/`maxTokens` clamps; ignore client model/system for non-admins; per-org atomic metering before paid calls |
| Medium | Synchronous 100-year reverse chart scan on request path blocks the Node event loop for all tenants | `astrology/engine/reverse-scan.ts` via calculation routes | Move to async heavy-worker job; guest span cap; deadline + dedicated limiter |
| Medium | Webhook + tenant-SMTP SSRF via DNS rebinding: guard checks literal host only, never resolved IP (TOCTOU) | `core/security/url-guard.ts`, `integrations/webhook.sender.ts`, `settings/smtp-settings.controller.ts` | Resolve + pin/check IP against private/reserved ranges at connect time; stream-cap responses; generic SMTP errors |
| Medium | Authenticated reports written to **public** storage zone; all guests share `GUEST_USER_ID`, defeating owner check on guest jobs | `heavy-worker/app/tasks/pdf_tasks.py`, `jobs.controller.ts`, `storage.controller.ts`, `astrology-public.middleware.ts` | Authenticated reports to private zone + owner authz on download; bind guest jobs per-job secret/IP (product decision on share links) |
| Medium | Production deploy uses floating deps (`npm install`, `@latest` wrangler/opennext); 4 apps have no lockfile committed | `deploy-frontend.yml`, `deploy-frontend-preview.yml`, `Dockerfile`, `ci.yml` | Commit lockfiles for all apps, `npm ci`, pin wrangler/opennext exact (Dependabot bumps) |
| Medium | `infrastructure/backups/r2-backup.sh` uploads **plaintext** `pg_dump` to R2 (contradicts Rule 11 "encrypted"); backup scripts use predictable `/tmp`, passphrase in argv, AES-CBC without AEAD | `infrastructure/backups/*` | Encrypt before upload (reuse backup engine), `mktemp -d`, `-pass env:`, AEAD (age) or signed manifest; purge old plaintext objects |
| Medium | CI→VPS SSH uses TOFU host-key (`ssh-keyscan`) and passes packed secrets in remote command argv (visible in `ps`/logs) | `deploy-vps.yml` and pattern in `gcp-ops.yml`, `mesh-wireguard.yml`, `vps-secrets-sync.yml`, `uptime-monitor.yml` | Pin host-key fingerprint secret (`StrictHostKeyChecking=yes`); send secrets via stdin/600 file, never argv |
| Medium | Prod→staging clone is exact 1:1 (password hashes, PII, payment refs) into weakly-hardened staging, predictable `/tmp` dump | `infrastructure/scripts/clone-prod-to-staging.sh` | Scrub/anonymize on clone, `mktemp -d`, expiry + break-glass confirm |
| Low | `err.message` leaked verbatim to clients in ~160 controller catches (global handler is safe; controllers bypass it) — worst: public payments plans/products, migration DDL errors, SMTP host oracle | many `modules/*/ *.controller.ts` | Central error mapping; production generic message + `requestId` (sweep as separate PR) |
| Low | Upload MIME is client-supplied and served back as `Content-Type` (mitigated by nosniff + inline allowlist) | `storage/storage.controller.ts` | Magic-byte sniffing + server-side allowlist |
| Low | Login lockout keyed by email only (targeted lockout DoS) + timing enumeration (no dummy bcrypt for unknown users) | `core/security/login-rate-limiter.ts`, `auth.service.ts` | IP+email counters, CAPTCHA/step-up instead of hard lock, dummy compare |
| Low | Stale claims: session-guard doesn't join users/orgs active status; some paths trust JWT `isSuperAdmin` claim only; `organization_members` not re-checked per request (revocation effective at refresh, ≤ access TTL) | `middlewares/session-guard.ts`, `rbac.middleware.ts`, storage/jobs controllers | Active-status join in session-guard; DB-recheck superadmin everywhere (pattern exists in rbac) |
| Low | CSP absent everywhere (navasanganakah Report-Only with unsafe-inline); HSTS referenced to Caddy for a Worker-deployed app | frontend `next.config.*` | CSP Report-Only → enforce rollout per app; verify deployed headers at edge |
| Low | No action is SHA-pinned; third-party actions receive powerful secrets (Play SA JSON); gitleaks tarball fetched without checksum | `.github/workflows/*` | Pin actions by digest (Dependabot `github-actions` exists); verify checksums |
| Low | Docker/root-images: no `USER`, no `cap_drop`/`read_only`, `:latest` tags, host-network caddy/cloudflared receive full `.env` | `docker-compose.yml`, `Dockerfile`, `heavy-worker/Dockerfile` | Digest pin, non-root user, `no-new-privileges`, per-service env scoping |
| Low | `ufw` rules written but firewall never enabled (`ufw --force enable` absent); no sshd hardening drop-in in repo | `infrastructure/scripts/system/0001_*` | Enable + default-deny; key-only sshd drop-in if access model is key-only |
| Low | Zoho Pay script loaded from CDN without SRI/pin (compromise ⇒ astrology-origin JS) | `astrology/lib/zoho-billing.ts` | Pin version + SRI if offered; CSP `script-src` allowlist when CSP enforces |
| Low | Preview cleanup job sources PR-head script with CF token in env; preview job persists checkout credentials while running PR `npm install` | `deploy-frontend-preview.yml` | `persist-credentials: false`; never source PR-head scripts with secrets in env |
| Low | Dependabot auto-merge decides major-vs-patch by parsing PR **title** | `dependabot-auto-merge.yml` | Decide from Dependabot metadata/diff, keep required checks + review on `main` |
| Info | Historical migrations contain a seeded bootstrap-admin password hash + comment (0010/0014); mitigated by 0023 lock script | `backend/shared/database/migrations/0010,0014,0023` | Migrations are immutable — owner action: confirm prod bootstrap account locked/rotated per 0023 + runbook |
| Info | GCP helper VPS is a separate trust zone (own SSH path, Uptime Kuma) without documented firewall/asset inventory in VPS rules | `rules/03`, `gcp-ops.yml` | Document helper-VPS invariants (loopback-only monitor port already enforced) |

## Needs Validation (deployment facts — owner checks, no severity assigned)

1. `ADMIN_ALLOWED_IPS` actually set (non-empty, non-`*`) on VPS **and** Worker envs — unset ⇒ IP perimeter is no-op in both layers (fail-open by design today).
2. `OIDC_PRIVATE_KEY` set in production — unset ⇒ id_tokens HS256-signed with `JWT_ACCESS_SECRET` and empty JWKS (`modules/auth/oidc.service.ts`).
3. `ALLOW_MOCK_FALLBACK` unset in production and `NODE_ENV=production` on every public host; `devOtp` never present in production responses (forgot-password/2FA) — non-production bundle would expose repo-known dev secrets.
4. Origin reachability: test direct-to-origin request with spoofed `CF-Connecting-IP` + `X-Forwarded-For` against `api.nasven.com` Caddy — can a client bypass the IP allowlist/rate-limit/guest-quota IP derivation?
5. Cloudflare zone-level deployed headers/R2 bucket privacy (does the zone add CSP/HSTS the apps lack? is `nasven-backups` private?).
6. GitHub repo Settings: default Actions token permission + branch protection required checks (affects fix for dependabot title parsing).
7. Heavy-worker network reachability (`0.0.0.0` bind in Docker CMD, FastAPI `/docs` enabled, old pins FastAPI 0.104.1/Starlette 0.27.0 — OSV scan pending) and whether 8000 is reachable beyond the Docker network.
8. Sibling-subdomain inventory for CSRF-without-token assessment (`*.nasven.com` origins are credentialed-CORS-allowed; SameSite=Lax covers cross-site, not same-site siblings).
9. `ufw status` + `sshd -T` on the live VPS (`vps-diagnose.yml` can be extended with presence-only flags).

## Checked OK (evidence)

- JWT: HS256 pinned, issuer+expiry checked (`core/security/crypto.ts`); access token rejected without DB session (`session-guard.ts`); 2h sliding inactivity; bcrypt 12; OTP atomic claim + attempt burn; 2FA purpose-bound challenges.
- Payments: raw-body HMAC with timing-safe compare, dedup keyed on signed-body fingerprint (not attacker header), amount/currency re-verification vs order, timestamp tolerance (Zoho ±5 min).
- OAuth: exact redirect_uri match, PKCE S256 mandatory for public clients, single-use codes (atomic claim, 5-min TTL), hashed client secrets.
- SQL: parameterized throughout sampled code; dynamic clauses use placeholders/hardcoded columns; pagination clamped. Storage path-traversal guard + vault containment present.
- Internal endpoints: timing-safe secret compares; `/metrics` loopback-or-token with proxy-header rejection (Rule 15 compliant in code).
- CODBody CORS: credentialed origins allowlist-gated; account-app redirect policy is URL-parsed allowlist with embedded-credential rejection.
- Client-side: no `postMessage`/`eval`/`document.write` sinks; article HTML through DOMPurify; no production sourcemaps; no secret-shaped `NEXT_PUBLIC_*` env; wrangler vars contain no secrets.
- CI: no `pull_request_target`; no event-data `${{ }}` injection into `run:` (env-mediated); fork-PR preview gate; gitleaks runs `--redact`.
- Infra: API/worker ports loopback-bound; no `privileged`/docker.sock; TLS keys 640 `root:caddy`; `.env` 600; vault 750/640; wireguard/livekit/coturn templates placeholder-only with generated secrets; backup engines refuse missing passphrase.
- Rules spot-checks: Rule 19 scan workflow compliant; Rule 02.9 present in both layers (header-trust mismatch fixed here for frontend); Rule 05 topology compliant (Workers only, no Pages); Rule 18 purity gate green (20→19 grandfathered after this PR).

## Verification performed for this PR

- `npx tsc --noEmit` (root) — pass; `npm run ci:check-limits` — pass; `npm run ci:check-runtime-purity` — pass
- `backend/tests/test-observability-and-webhook-retry.ts` (NODE_ENV=test) — full suite pass
- Frontend typecheck: admin + vartalekh (`tsc --noEmit`) pass; astrology + consult tsconfigs pass; nasven-site/yagya-ashram local tsc blocked by pre-existing missing per-app deps (`lucide-react`, `motion`) — unrelated to these config-only changes, CI installs deps
- GitHub secrets `CI_PG_PASSWORD` + `CI_ADMIN_PASSWORD` created (values never printed); `gh secret list` confirms presence

## Follow-up order (suggested)

1. Owner NV checks (above) — especially ADMIN_ALLOWED_IPS / OIDC_PRIVATE_KEY / ALLOW_MOCK_FALLBACK on the live VPS.
2. Refresh-token rotation + session binding (backend, one PR with tests).
3. `err.message` central-mapping sweep (one PR, controller by controller).
4. Token-in-localStorage → HttpOnly cookie migration, admin app first (highest blast radius).
5. Backup encryption + SSH host-key pinning (infra PRs).
6. Lockfiles + `npm ci` + action digest pinning (supply-chain PR).
7. AI quotas/clamps, heavy-job quotas, reverse-scan async (resource PRs).

## Phase 2 fixes (applied after initial report)

- **Refresh-token rotation**: every refresh rotates the stored hash (previous hash kept 60s grace for concurrent tabs; replay after grace revokes the session + CRITICAL audit event); 30-day absolute session ceiling; OAuth sessions bound to `client_id` (migration `0076_session_refresh_rotation.sql`, additive). Password-login sessions remain unbound by design.
- **Session-guard account-state revalidation**: deleted users and revoked/deactivated org memberships now fail closed instead of surviving until token expiry (superadmins exempt from membership leg).
- **Claim-only superadmin checks** in storage vault access, jobs list/status scoping, and security-settings replaced with DB-verified checks (`core/security/superadmin.ts`).
- **Login limiter**: failures tracked under email **and** IP keys (`e:`/`i:` prefixed rows); success clears only the email counter. Unknown-email logins run a dummy bcrypt compare (timing equalization).
- **AI cost bounds**: prompt ≤ 8000 chars, `maxTokens` clamped 1..4096, temperature 0..2 at controller **and** orchestrator; client `model`/`systemInstruction` honored only for OWNER/ADMIN/superadmin.
- **Reverse (Nashta Jataka) scan**: 10s wall-clock deadline in the day loop (error instead of pinning the event loop).
- **Job dispatch policy**: jobType allowlist, OWNER/ADMIN gate for `PDF_INVOICE`/`BULK_IMPORT`/`OCR_EXTRACT`, 2 MB payload cap (`modules/jobs/jobs.policy.ts`); worker-callback media registration extracted to `jobs.callback.ts` (visibility still derived from storage-key zone).
- **Upload MIME**: stored type now comes from magic-byte sniffing (`modules/storage/mime-sniff.ts`), never the client-declared type.
- **`err.message` targeted fixes**: public payments plans/products, admin overview/sync catches, system controller, SMTP settings (GET/SAVE/TEST/DELETE), incoming-webhook ingestion, jobs controller — generic client messages + server-side logging. Remaining controller-wide sweep (~150 sites) stays phased in the table above.
- **Login limiter calibration** (post-CI fix): IP spray backstop threshold is 25 failures/15 min (per-account stays 5) and a proven login clears both counters — the shared 5-strike IP key locked unrelated users behind one NAT (and broke the CI suite on 127.0.0.1).

## Phase 3 fixes (worker / SSRF / backup)

- **Authenticated report PDFs private by default**: worker writes to `private/astrology_reports/` unless the dispatch payload explicitly sets `isPublicReport: true` (guest share-link flow); reports controller now dispatches the full job payload (owner + flag) instead of bare report data; download-URL fallback respects `is_public`; callback uploader resolution honours `ownerUserId`.
- **SSRF DNS-rebinding**: `assertSafeExternalUrlResolved` / `assertSafeExternalHostResolved` resolve the hostname and reject if any A/AAAA record is private/reserved — used by the webhook sender and tenant SMTP save/test. Webhook responses are stream-capped at 64 KB; guard-blocked deliveries are non-retryable.
- **Worker bounds**: FastAPI interactive docs disabled; job execution bounded by a 2-slot semaphore; unknown jobTypes fail visibly instead of echoing payloads as success.
- **r2-backup.sh**: dumps are AES-256-CBC encrypted (`BACKUP_PASSPHRASE`, fail-fast when unset) before R2 upload; plaintext upload removed.

## Phase 4 fixes (admin cookie session + CSP headers)

- **Admin refresh token → HttpOnly cookie**: dedicated host-only, `Path=/api/v1/admin/auth`-scoped `nasven_admin_refresh_token` cookie set on admin login/2FA/refresh and cleared on logout; admin refresh accepts body → admin cookie → legacy SSO cookie (transition). Public-portal SSO cookies untouched (admin isolation preserved by design).
- **Admin frontend**: refresh token no longer persisted in localStorage (legacy copies migrated once via body fallback, then dropped); refresh goes through `/api/v1/admin/auth/refresh` with credentials. Access token remains short-lived (2h) in localStorage — memory-only access-token migration stays phased per app.
- **CSP Report-Only** header added to account, admin, astrology, consult, vartalekh, nasven-site, yagya-ashram (navasanganakah already had one). Non-blocking by design; enforcing follows after violation review. Permissions-Policy added where missing (admin, account, nasven-site, yagya-ashram).

## Phase 5 fixes (infra / supply chain)

- **Deterministic installs**: committed lockfiles for account, astrology, nasven-site, yagya-ashram (the four apps that had none); deploy-frontend, deploy-frontend-preview, deploy-acharypdt-worker, root CI jobs and the root Dockerfile now use `npm ci`. (The `@opennextjs/cloudflare@latest` / `wrangler@latest` build-time installs stay floating per Rule 05's documented rationale.)
- **SSH host-key pinning (deploy)**: `deploy-vps.yml` verifies the VPS host key against the optional `VPS_HOST_KEY_FINGERPRINT` secret and then connects with `StrictHostKeyChecking=yes`; unset keeps TOFU with a loud warning. Secrets-in-argv restructure for the other workflows remains documented in the table above.
- **Backup engine hardening**: staging dir via `mktemp -d` (0700) instead of predictable `/tmp/nasven_backup_<ts>`; passphrase passed via `-pass env:` instead of argv.
- **Firewall enablement**: system script 0001 now sets default-deny inbound and runs `ufw --force enable` (fresh installs; already-run hosts unaffected — verify with `ufw status`).
- **Diagnostics**: `vps-diagnose.yml` now prints presence-only (SET/UNSET) status for `OIDC_PRIVATE_KEY`, `ADMIN_ALLOWED_IPS`, `ADMIN_EMERGENCY_KEY`, `ALLOW_MOCK_FALLBACK`, `METRICS_TOKEN` — resolving the Phase-1 NV checks without exposing values.
- **Docs**: `rules/03` §7 documents the GCP helper VPS trust zone (external monitor only, loopback UI, no production secrets). `.dockerignore` now excludes `secrets/`.
