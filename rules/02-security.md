# Rule 02 — Security (सुरक्षा संविधान)

## 1. Secrets (सर्वोच्च नियम)

1. **Secrets never enter git.** No passwords, keys, tokens or certs in any file
   tracked by git. `.env` files are gitignored and chmod 600.
2. Every secret is generated with `openssl rand -hex 32` (or equivalent CSPRNG),
   stored ONLY in the VPS `.env` (never in chat history, docs, or scripts).
3. Production fails fast: if a required secret is missing or weak, the process
   refuses to start — **no default/hardcoded fallback**.
4. Secret rotation: master admin password (system script 0006), DB password,
   JWT secrets are per-VPS random. Rotation is a one-command operation.

## 2. Least Privilege

1. Application DB role (`nasven_user`) is NOT superuser — grants + object
   ownership only, scoped to `nasven_db`.
2. The only privileged helper is `/usr/local/sbin/nasven-caddy-apply` (system
   script 0007), allowed via a scoped NOPASSWD sudoers entry for exactly one
   command. No other sudo from application code.
3. Node processes run as the deploy user, bind to `127.0.0.1` only; Caddy is the
   single public gateway on 80/443.

## 3. Network & Firewall

1. UFW (or provider firewall) default-deny. Public ports ONLY:
   22 (SSH, key-auth), 80/443 (Caddy). Everything else internal.
2. WebRTC ports (when LiveKit is in use): 7880-7881 TCP, 50000-60000 UDP,
   3478 UDP — opened explicitly, never by default.
3. PostgreSQL/Redis/Node ports must never be exposed publicly.

## 4. TLS & Certificates

1. All public domains terminate TLS at Caddy. Certificates are installed
   EXCLUSIVELY through the hosting panel (upload → validate → Apply) —
   hand-editing Caddy or cert files is forbidden.
2. Production certificates are Cloudflare **Origin CA** certs; Cloudflare SSL
   mode is **Full (strict)**. Self-signed certs are bootstrap-only.
3. Private keys: `root:caddy` 640, cert 644, directory `/etc/ssl/nasven/`.

## 5. Accounts & Universal Single Auth Law

1. **Single User Table (`users`):** All user identities across all monorepo applications (LMS, Astrology, CRM, Books, Admin, Corporate Sites) reside strictly in the central `users` table. Module-specific user tables (e.g. `astrology_users`) are strictly forbidden.
2. **Modular Extension Profiles:** Module-specific data lives in domain extension tables (e.g. `lms_student_profiles`, `astrology_api_keys`, `crm_profiles`) that reference `users(id)` with `ON DELETE CASCADE`.
3. **Universal Gateways Only:** All portal authentication flows strictly through central endpoints:
   - Registration: `POST /api/v1/auth/register`
   - Authentication: `POST /api/v1/auth/login`
   - Session Verification: `GET /api/v1/auth/me`
   - Token Refresh: `POST /api/v1/auth/refresh`
   - Session Revocation: `POST /api/v1/auth/logout`
   App-specific auth routes (`/astrology/auth/login`, `/lms/register`) are prohibited.
4. **Zero-Click Cross-Subdomain SSO:** Every portal under `*.nasven.com` must support automatic session detection via root shared cookie `Domain=.nasven.com` and unified storage key `nasven_access_token`. A user logged into any portal is automatically recognized across all portals.
5. Master admin password is random per VPS and rotated by system script 0006; demo/corporate seed accounts are locked in production.
6. JWTs: short-lived access (15m) + refresh tokens in DB; secrets >= 32 bytes.
7. Superadmin-only routes (hosting panel, migrations, tenants) require OWNER role; unauthenticated access must 401, forbidden 403.

## 6. Health & Honesty

1. Production health checks report the TRUTH: DB unreachable = HTTP 503.
2. Silent `|| true` on migration/DB operations is forbidden in production paths.
3. Failure is loud and logged; failures are never masked by mock fallback in production.
