# 24 — All secrets live in GitHub Actions (single source of truth)

Status: **enforced** · Applies to every workflow, every VPS, every module.

## Core API on Cloud Run: Google Secret Manager (Director, 2027-01-01)

The Core API is moving from the VPS to Cloud Run in project `nasven`. For the
Core API runtime, **Google Secret Manager is the authoritative store**. The
name registry is `infrastructure/gcp/core-api-runtime.json`, the secret id is
`nasven-system-<env>-<name>`, and setup is in `infrastructure/gcp/README.md`.

1. Cloud Run reads only pinned numeric secret versions through its runtime
   service account. It never reads GitHub secrets. `deploy-core-cloud-run.yml`
   contains no `secrets.*` reference.
2. `gcp-secrets.yml` `seed-production` is a one-time migration from GitHub to
   Secret Manager. After it runs, a value changes in Secret Manager first.
   `sync-github-apply` then copies production values back into GitHub for
   workflows that still read GitHub. It runs only in the protected
   `secrets-admin` environment on `main`.
3. Non-secret settings live in the JSON secret `nasven-system-<env>-core-api-vars`.
   Never put a credential there or in GitHub Variables.
4. Production VPS deploys (`deploy-vps.yml`, `vps-secrets-sync.yml`) run
   only while the repository variable `VPS_DEPLOY_ENABLED` is `true`, as an
   emergency rollback path.
5. The GitHub inventory and presence checks below stay binding for every
   workflow that still reads GitHub secrets. Other services move only with
   their own reviewed change.

## The rule

1. **GitHub repository secrets** (Settings → Secrets and variables → Actions)
   are the **only** home of secret values, except the Core API runtime,
   whose authoritative store is Google Secret Manager (section above). A value that authenticates,
   decrypts or spends money exists there first — nowhere else.
2. A secret value must **never** exist only in: a hand-edited VPS `.env`,
   chat, docs, code, workflow files, or CI logs. VPS `.env` files are deploy
   **targets** written by workflows (`deploy-vps.yml`, `vps-secrets-sync.yml`,
   `deploy-cowork.yml`), never sources. To change a secret: update GitHub,
   re-run the sync/deploy workflow (rotation, Rule 07 §5).
3. Every `secrets.<NAME>` reference in `.github/workflows/` must be
   registered in the inventory below (Required or Optional) **before** it is
   used. An unregistered reference fails the audit — register first, then use.
4. Secret **values** are never printed by the audit. It reports names only.

Disposable test fixtures may be generated within a single isolated CI job.
Mask them before exporting, use loopback access, tear down the test database
and never send their values to logs, artifacts or another job. No application
or deployment credential may be substituted as a CI fixture.

## Naming convention (module VPS pattern)

`<PLATFORM>_HOST`, `<PLATFORM>_USERNAME`, `<PLATFORM>_SSH_KEY`, optional
`<PLATFORM>_PORT`:

| Prefix | Host | Role |
| ------ | ---- | ---- |
| `VPS_*` | AWS primary VPS | core-api production backend |
| `GCP_*` | GCP free VPS | telephony / PBX |
| `ORACLE_*` | Oracle VPS | module services (e.g. Cowork LangGraph) |

Service secrets keep their service names (e.g. `GOOGLE_API_KEY` for the
LangGraph Python service, `GEMINI_API_KEY` for the core-api Gemini adapter,
`COWORK_LANGGRAPH_SECRET` shared between core-api and LangGraph). The two
Google key names exist because two runtimes read different env names; both
may hold the same Google AI Studio key value.

## Registered inventory (machine-read by `secrets-check.yml` — keep markers)

### Required secrets — must exist in GitHub Actions

<!-- REQUIRED-SECRETS-BEGIN -->
- `VPS_HOST`
- `VPS_SSH_KEY`
- `NEON_DATABASE_URL`
- `MIGRATION_ADMIN_SECRET`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `INTERNAL_WORKER_SECRET`
- `PORTAL_ENCRYPTION_KEY`
- `SMTP_USER`
- `SMTP_PASS`
- `OIDC_PRIVATE_KEY`
- `METRICS_TOKEN`
- `ADMIN_ALLOWED_IPS`
- `ADMIN_EMERGENCY_KEY`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `GCP_HOST`
- `GCP_USERNAME`
- `GCP_SSH_KEY`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `ASTROLOGY_RAZORPAY_KEY_ID`
- `ASTROLOGY_RAZORPAY_KEY_SECRET`
- `ASTROLOGY_RAZORPAY_WEBHOOK_SECRET`
- `PLAY_SERVICE_ACCOUNT_JSON`
- `KEYSTORE_BASE64`
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS`
- `KEY_PASSWORD`
- `ORACLE_HOST`
- `ORACLE_USERNAME`
- `ORACLE_SSH_KEY`
- `GOOGLE_API_KEY`
- `COWORK_LANGGRAPH_SECRET`
<!-- REQUIRED-SECRETS-END -->

### Optional secrets — workflows degrade gracefully when unset (warning only)


> Note: GitHub Actions reserves the `GITHUB_` prefix for built-in secrets, so OAuth client credentials must be named `COWORK_GITHUB_CLIENT_ID` / `COWORK_GITHUB_CLIENT_SECRET` (never `GITHUB_OAUTH_*`).

<!-- OPTIONAL-SECRETS-BEGIN -->
- `VPS_USERNAME`
- `VPS_PORT`
- `VPS_APP_DIR`
- `VPS_HOST_KEY_FINGERPRINT`
- `GCP_PORT`
- `ORACLE_PORT`
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `LIVEKIT_API_KEY`
- `TURNSTILE_SECRET_KEY`
- `LIVEKIT_API_SECRET`
- `LIVEKIT_URL`
- `ZOHO_PAYMENTS_ACCOUNT_ID`
- `ZOHO_PAYMENTS_API_KEY`
- `ZOHO_PAYMENTS_SIGNING_KEY`
- `ZOHO_PAYMENTS_CLIENT_ID`
- `ZOHO_PAYMENTS_CLIENT_SECRET`
- `ZOHO_PAYMENTS_REFRESH_TOKEN`
- `ZOHO_PAYMENTS_WEBHOOK_SECRET`
- `ASTERISK_ARI_PASSWORD`
- `ASTERISK_ARI_URL`
- `ASTERISK_ARI_USERNAME`
- `SIP_PASS_1001`
- `SIP_PASS_1002`
- `CI_ADMIN_PASSWORD`
- `CI_PG_PASSWORD`
- `GOOGLE_INDEXING_SA_JSON`
- `INDEXNOW_KEY`
- `VARTALEKH_INTEGRATION_KEY`
- `ZOHO_CPAAS_API_KEY`
- `ZOHO_FROM`
- `COWORK_FRONTEND_URL`
- `ZOHO_BOOKS_CLIENT_ID`
- `ZOHO_BOOKS_CLIENT_SECRET`
- `COWORK_GITHUB_CLIENT_ID`
- `COWORK_GITHUB_CLIENT_SECRET`
- `AI_KEY_ENCRYPTION_SECRET`
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `SLACK_CLIENT_ID`
- `SLACK_CLIENT_SECRET`
- `NOTION_CLIENT_ID`
- `NOTION_CLIENT_SECRET`
- `COWORK_ZOHO_REDIRECT_URI`
- `COWORK_GOOGLE_REDIRECT_URI`
- `COWORK_GMAIL_REDIRECT_URI`
- `COWORK_GOOGLE_DRIVE_REDIRECT_URI`
- `COWORK_SLACK_REDIRECT_URI`
- `COWORK_NOTION_REDIRECT_URI`
- `COWORK_GITHUB_REDIRECT_URI`
- `ZOHO_MAIL_CLIENT_ID`
- `ZOHO_MAIL_CLIENT_SECRET`
- `COWORK_ZOHO_MAIL_REDIRECT_URI`
- `ZOHO_PROJECTS_CLIENT_ID`
- `ZOHO_PROJECTS_CLIENT_SECRET`
- `COWORK_ZOHO_PROJECTS_REDIRECT_URI`
- `VISHTUTI_TOKEN`
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET`
- `FIREBASE_SERVICE_ACCOUNT_JSON`
- `GOOGLE_SERVICES_JSON_BASE64`
<!-- OPTIONAL-SECRETS-END -->

## Enforcement

1. `.github/workflows/secrets-check.yml` — **static scan** (every PR that
   touches workflows): referenced-but-unregistered secret names fail.
2. Same workflow — **presence audit** (push to `main`, daily schedule,
   manual dispatch): missing Required secrets fail the run and are listed by
   name; missing Optional secrets only warn. Presence is skipped on PRs
   because GitHub withholds secrets from fork PRs.
3. `.github/workflows/secret-scan.yml` (gitleaks, Rule 19) still guards repo
   content on every push/PR.

## Adding a new secret (checklist)

1. Register the name above (Required or Optional).
2. Add the value under Settings → Secrets and variables → Actions.
3. Reference it in the workflow / pack list.
4. Run Actions → "Secrets Audit — Rule 24" → Run workflow; expect green.

## Sync paths (GitHub → where values land)

| Secret group | Written to | By |
| ------------ | ---------- | -- |
| App secrets (`pack-app-secrets.py` list) | AWS VPS `.env` → api container | `vps-secrets-sync.yml` / `deploy-vps.yml` |
| `ORACLE_*` + `GOOGLE_API_KEY` + `COWORK_LANGGRAPH_SECRET` | Oracle VPS `langgraph_cowork/.env` | `deploy-cowork.yml` |
| `VISHTUTI_TOKEN` (+ derived `VISHTUTI_BASE_URL`) | Oracle VPS `/etc/vishtuti.env` + `langgraph_cowork/.env` | `deploy-vishtuti.yml` / `deploy-cowork.yml` |
| `R2_*` (account id, access keys, bucket) | private Cloudflare R2 (model zip download) | `deploy-vishtuti.yml` |
| `COWORK_LANGGRAPH_URL` / `COWORK_LANGGRAPH_SECRET` | AWS VPS `.env` → api container | `deploy-cowork.yml` link job + pack sync |
| Zoho Mail/Projects OAuth (`ZOHO_MAIL_*`, `ZOHO_PROJECTS_*`, redirect URIs) | AWS VPS `.env` -> api container via pack | `deploy-vps.yml` / `vps-secrets-sync.yml` |
| Cowork connector OAuth secrets (below) | AWS VPS `.env` -> api container | `deploy-vps.yml` / `vps-secrets-sync.yml` pack sync |
| Firebase FCM (`FIREBASE_SERVICE_ACCOUNT_JSON`, `GOOGLE_SERVICES_JSON_BASE64`) | AWS VPS `.env` (HTTP v1 sender) / Android CI `google-services.json` (cleaned up) | `deploy-vps.yml` / `vps-secrets-sync.yml` / `deploy-astrology-app-play.yml` |
