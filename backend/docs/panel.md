# Sovereign Hosting Panel — Authoritative Documentation

**Module:** `/api/v1/hosting` (backend/services/core-api/src/modules/hosting/)  
**Brand:** NASVEN  
**Security:** Superadmin (OWNER) JWT required on every endpoint  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — mounted at `/api/v1/hosting` with access-control coverage in `backend/tests/test-admin-ip-allowlist.ts`; live Caddy/Origin CA state is not certified by this document.  
**Purpose:** Manage public domains, Cloudflare Origin CA certificates, and the
Caddy reverse proxy from the Admin Console — no SSH, no manual file edits.

---

## 1. Architecture

```text
Admin Console (admin.nasven.com)
        │  JWT (OWNER)
        ▼
Core API /api/v1/hosting (Node, port 3000, non-root)
        │  reads/writes
        ▼
PostgreSQL hosting_domains table   ──►  Caddyfile generated in memory
        │                                    │ staged
        ▼                                    ▼
/var/nasven/panel/staging/         (Caddyfile + certs/<domain>/cert.pem,key.pem)
        │
        │  sudo -n /usr/local/sbin/nasven-caddy-apply   (NOPASSWD, scoped)
        ▼
/etc/caddy/Caddyfile  +  /etc/ssl/nasven/<domain>/{cert,key}.pem
        │
        ▼
systemctl reload caddy   ──►  https://<domain>  ──►  127.0.0.1:<internal port>
```

**Least privilege:** the Node process NEVER runs as root. The only privileged
operation is the audited helper installed by system script 0007, allowed via a
scoped sudoers entry (`<user> ALL=(root) NOPASSWD: /usr/local/sbin/nasven-caddy-apply`).

## 2. Database

Table `hosting_domains` (migration 0015):

| Column       | Type      | Notes                                        |
| ------------ | --------- | -------------------------------------------- |
| id           | UUID      | primary key                                  |
| domain       | VARCHAR   | unique, lowercase, e.g. `app.nasven.com`     |
| target_port  | INTEGER   | internal loopback port 1-65535               |
| tls_mode     | VARCHAR   | `origin` (uploaded cert) or `auto`           |
| cert_path    | VARCHAR   | `/etc/ssl/nasven/<domain>/cert.pem`          |
| key_path     | VARCHAR   | `/etc/ssl/nasven/<domain>/key.pem`           |
| notes        | VARCHAR   | human label                                  |
| is_enabled   | BOOLEAN   | included in Caddyfile only when true         |

Default seed (standard sovereign topology):
`api.nasven.com→3000`, `admin.nasven.com→3100`, `nasven.com/www→3001`,
`navasanganakah.com/www→3002`, `lms→3101`, `crm→3102`, `books→3103`,
`astrology→3104`, `yagyaashram.com/www→3105`, `livekit→7880`.

### 2.1 Canonical Apex-to-WWW Redirection Law (कैनोनिकल Apex-से-WWW नियम)

Every apex root domain (`domain.com` without subdomain) MUST permanently redirect (`HTTP 301`) to its canonical `www.` counterpart:
- `nasven.com` ──(301)──► `https://www.nasven.com`
- `navasanganakah.com` ──(301)──► `https://www.navasanganakah.com`
- `yagyaashram.com` ──(301)──► `https://www.yagyaashram.com`

In the `hosting_domains` database:
1. Apex record (`yagyaashram.com`): `redirect_to = 'www.yagyaashram.com'` (generates Caddy `redir https://www.yagyaashram.com{uri} permanent`).
2. Canonical host (`www.yagyaashram.com`): `redirect_to = NULL` (generates Caddy `reverse_proxy 127.0.0.1:3105`).
3. Application subdomains (`api.`, `admin.`, `lms.`, `crm.`, `astrology.`, `livekit.`) do NOT use `www.` and serve traffic directly.

## 3. API Endpoints

### 3.1 List domains — `GET /api/v1/hosting/domains`
Returns every domain plus `hasCertificate` (staged cert present or not).

### 3.2 Add domain — `POST /api/v1/hosting/domains`
```json
{ "domain": "app.nasven.com", "targetPort": 3105, "notes": "My new app" }
```

### 3.3 Update domain — `PUT /api/v1/hosting/domains/:id`
Partial update of `targetPort`, `isEnabled`, `tlsMode`, `notes`.

### 3.4 Delete domain — `DELETE /api/v1/hosting/domains/:id`

### 3.5 Upload Origin CA certificate — `POST /api/v1/hosting/domains/:id/certificate`
```json
{ "certPem": "-----BEGIN CERTIFICATE-----\n...", "keyPem": "-----BEGIN PRIVATE KEY-----\n..." }
```
Validation: PEM parse, validity window, expiry, and **public/private key match**.
On success the pair is staged; nothing goes live until Apply.

### 3.6 Preview generated Caddyfile — `GET /api/v1/hosting/caddyfile`

### 3.7 Apply — `POST /api/v1/hosting/apply`
Refuses when an enabled domain has no staged certificate (lists the missing
domains). Otherwise stages + applies via the helper and returns the result.

### 3.8 Status — `GET /api/v1/hosting/status`
Totals, helper presence, last apply status file.

## 4. Cloudflare Origin CA Certificate Workflow

1. Cloudflare Dashboard → SSL/TLS → Origin Server → **Create Certificate**
   (15-year RSA, hostnames `*.nasven.com` and `nasven.com`).
2. Copy the Origin Certificate into `certPem` and the Private Key into `keyPem`.
3. Upload via the Admin Console (Hosting & Domains → certificate icon).
4. Press **Apply** — the panel validates, installs to `/etc/ssl/nasven/`, and
   reloads Caddy.
5. Cloudflare SSL/TLS mode: **Full (strict)**.

## 5. VPS Prerequisites (one-time)

System script 0007 must run once (automatically via `run-scripts.sh`):
```bash
bash infrastructure/scripts/system/0007_install_hosting_panel_helper.sh
```
This installs `/usr/local/sbin/nasven-caddy-apply`, the scoped sudoers file,
and the staging vault. Caddy must be installed (setup-vps.sh does this).

## 6. Failure & Recovery

- Helper missing → Apply returns a clear instruction to run script 0007.
- `caddy validate` failure → nothing is copied; live config stays untouched.
- Last apply result is always recorded in `/var/nasven/panel/status.json`.
- Emergency manual restore:
  `sudo cp infrastructure/caddy/Caddyfile /etc/caddy/Caddyfile && sudo systemctl reload caddy`