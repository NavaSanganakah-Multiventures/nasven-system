# Rule 07 — Secrets & Environment (गुप्त कुंजियों का संविधान)

## 1. What counts as a secret

JWT secrets, DB passwords, `MIGRATION_ADMIN_SECRET`, `INTERNAL_WORKER_SECRET`,
LiveKit keys, TURN credentials, SMTP passwords, Cloudflare Origin CA private
keys, SSH keys, master admin password — **everything** that could authenticate
or decrypt.

## 2. Creation (बनाना)

1. `openssl rand -hex 32` for tokens/secrets; DB passwords `openssl rand -hex 24`.
2. Master admin password: alphanumeric 20 chars, generated and rotated by
   system script 0006 — per VPS, never shared.
3. Certificates come ONLY from Cloudflare → SSL/TLS → Origin Server.

## 3. Storage (रखना)

1. On the VPS: `~/nasven-backend/.env` (chmod 600, root-owned when setup runs
   as root). Never in git (gitignored).
2. TLS keys on disk: `/etc/ssl/nasven/<domain>/key.pem` — `root:caddy 640`.
3. GitHub: only via **Repository Secrets** for CI (`VPS_SSH_KEY`, etc.), never
   in workflows or docs.

## 4. Sharing (बाँटना)

1. Secrets are NEVER pasted in chat/PRs/issues. When a certificate must be
   transferred, it is staged directly on the VPS and files are `shred`-ded
   immediately after install.
2. If a secret is ever exposed → **rotate immediately** (new branch flow for
   code changes; on the VPS, regenerate and redeploy).

## 5. Rotation (बदलना)

| Secret | How |
| ------ | --- |
| Master admin password | re-run system script 0006 rotation logic |
| DB password | `ALTER ROLE ... PASSWORD`, update `.env`, restart API |
| JWT secrets | regenerate in `.env`, restart API (invalidates sessions) |
| Origin CA cert | new cert from Cloudflare → panel upload → Apply |
| SMTP/other | update `.env` values, restart process |

## 6. Env Loading

1. The API loads `.env` via `process.loadEnvFile` (no third-party dotenv
   dependency); process-provided variables always win.
2. `.env.example` documents every variable but contains NO real values.
3. Staging uses `.env.staging` with its own isolated DB/vault.

~~**PLANNED** — The [Secret Manager pilot](../infrastructure/SECRET-MANAGER-MIGRATION.md)
documents version pinning, recovery and rotation for future migrated names.
It does not change the current source or authorize any credential transfer.~~

**Superseded 2027-01-02 for the Core API only** (reason: Rule 24 already makes
Google Secret Manager the authoritative store for the Core API on Cloud Run,
Director 2027-01-01; evidence: `deploy-core-cloud-run.yml` reads pinned Secret
Manager versions; approval: the Director's merge of this PR). The split is now:

- **Core API on Cloud Run:** Secret Manager is the source (Rule 24). The VPS
  `.env` is not read by it.
- **VPS rollback path and every workflow/service not yet migrated:** §3 and §7
  (VPS `.env`, GitHub repository secrets) stay in force, so a rollback to the VPS
  still has its secrets.
- Version pinning, recovery and rotation detail remain in the
  [Secret Manager pilot](../infrastructure/SECRET-MANAGER-MIGRATION.md). The pilot
  still authorizes no credential transfer; each migration is its own approval.

## 7. Single source: GitHub Actions (Rule 24)

Every production secret value must exist as a GitHub repository secret and
be registered in Rule 24 before any workflow may reference it. VPS `.env`
files are written by sync workflows only — never hand-edit a secret into a
VPS `.env`; change GitHub, re-run sync. Module VPS naming: `VPS_*` (AWS
primary), `GCP_*` (GCP telephony), `ORACLE_*` (Oracle module host —
`ORACLE_HOST`, `ORACLE_USERNAME`, `ORACLE_SSH_KEY`).