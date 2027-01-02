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

1. **Single User Table (`users`):** All user identities across all monorepo applications (`frontend/apps/{astrology,yagya-ashram,admin,account,nasven-site,navasanganakah-site}`; legacy SaaS apps retiring under Rule 20 §4) reside strictly in the central `users` table. Module-specific user tables (e.g. `astrology_users`) are strictly forbidden.
2. **Modular Extension Profiles:** Module-specific data lives in domain extension tables (e.g. `astrology_api_keys`; legacy `lms_student_profiles` / `crm_profiles` retiring across Phases D1–D4) that reference `users(id)` with `ON DELETE CASCADE`.
3. **Universal Gateways Only:** All portal authentication flows strictly through central endpoints:
   - Registration: `POST /api/v1/auth/register`
   - Authentication: `POST /api/v1/auth/login`
   - Session Verification: `GET /api/v1/auth/me`
   - Token Refresh: `POST /api/v1/auth/refresh`
   - Session Revocation: `POST /api/v1/auth/logout`
   App-specific auth routes (`/astrology/auth/login`, `/lms/register`) are prohibited.
4. **OpenID Connect (OIDC) Unified SSO:** Every portal (`astrology`, `yagya-ashram`, `admin`, `nasven-site`, and mobile sync clients) authenticates exclusively via **OpenID Connect 1.0 (Authorization Code + PKCE S256)** against `/api/v1/oauth/authorize`, `/api/v1/oauth/token`, and `/api/v1/oauth/userinfo`, with `account.nasven.com` as the sole login/2FA/registration UI and `HttpOnly` IdP session cookies scoped to the central auth gateway. Direct password collection or JS-readable cross-subdomain token cookies in client apps are prohibited.
5. Master admin password is random per VPS and rotated by system script 0006; demo/corporate seed accounts are locked in production.
6. JWTs: short-lived access (15m) + refresh tokens in DB; secrets >= 32 bytes.
7. Superadmin-only routes (hosting panel, migrations, tenants) require OWNER role; unauthenticated access must 401, forbidden 403.

## 6. Health & Honesty

1. Production health checks report the TRUTH: DB unreachable = HTTP 503.
2. Silent `|| true` on migration/DB operations is forbidden in production paths.
3. Failure is loud and logged; failures are never masked by mock fallback in production.

## 7. Managed Database & Network Isolation

1. **Single managed database (`DATABASE_URL`):** Production uses **Neon PostgreSQL** exclusively, supplied through the `DATABASE_URL` repository secret → VPS `.env` (mode 600). The URL is never committed to git (`Rule 19`). The VPS does not host a production PostgreSQL.
2. **One private channel:** On `RUNTIME=node-vps`, the `db` adapter connects to Neon over TLS using `DATABASE_URL`; the retired `workers` path may only use the Hyperdrive binding. Do not add a second database dialect.
3. **Strict firewall isolation:** The VPS blocks port 5432 from the internet by UFW; no local PostgreSQL listener is required. All client access flows through authenticated REST APIs (`https://api.nasven.com/api/v1/*`). Direct external DB connections are forbidden.

## 8. Organization-Scoped RBAC Boundaries & Dual-Zone Storage Vault

1. **Strict Context Boundaries:** All permissions are evaluated strictly within the context of the active `(org_id, user_id)` in `organization_members`. A member with read-only or limited permissions in Org A CANNOT access financial ledgers, billing data, or administrative settings (enforced via `rbacMiddleware` returning HTTP 403 Forbidden).
2. **Sovereign Multi-Org Provisioning:** Any authenticated user may 1-click auto-provision a separate `BUSINESS` organization (`POST /api/v1/auth/ensure-business-org`) where they are `OWNER`, with 100% mathematical `org_id` data isolation across all organizations. *(Legacy Books/CRM role bindings retire in Phase D1.)*
3. **Dual-Zone Vault Storage Security:** In-built VPS local storage (`/var/nasven/storage`) is strictly partitioned:
   - **Public Zone (`public/`):** Streamable directly via `/api/v1/storage/public/:file_id` without authentication (avatars, banners, course thumbnails).
   - **Private Vault (`private/`):** Strictly protected under `/api/v1/storage/files/:file_id` requiring valid JWT and tenant `org_id` authorization. Unauthorized callers receive HTTP 403 Forbidden. Zero external cloud storage lock-in.

## 9. Superadmin IP Allowlist & Access Hardening Law

1. **Defense-in-Depth Administrative Perimeter:**
   Access to the Superadmin Master Console (`admin.nasven.com`) and all platform-level administrative API endpoints (`/api/v1/system/*`, `/api/v1/hosting/*`, `/api/v1/subscriptions/admin/*`) is strictly constrained to authorized administrative networks.
2. **Network Allowlist Enforcement (`ADMIN_ALLOWED_IPS`):**
   - The production environment defines a comma-separated list of allowed IPs, CIDR subnets (e.g. `103.21.0.0/16`), or wildcard prefixes (`103.21.*`) in `ADMIN_ALLOWED_IPS`.
   - Client IP is extracted reliably from Cloudflare headers (`cf-connecting-ip`), reverse proxy headers (`x-real-ip`, first hop of `x-forwarded-for`), and internal socket connections. Loopback (`127.0.0.1`, `::1`) is always permitted for internal inter-service automation.
   - Any request originating from an unauthorized IP is instantly rejected with **HTTP 403 Forbidden** (`FORBIDDEN_IP_RESTRICTED`), even if the caller possesses valid superadmin credentials.
3. **Emergency Rescue Key Protocol (`ADMIN_EMERGENCY_KEY`):**
   - To guard against accidental administrator lockout during travel or dynamic ISP IP reassignment, the system supports an emergency cryptographic rescue bypass key configured in `ADMIN_EMERGENCY_KEY`.
   - Supplying this key via HTTP header `x-admin-rescue-key` or query parameter `admin_rescue_key` safely bypasses the IP filter while maintaining all other cryptographic and role verification checks (`is_superadmin = true`).
4. **Dual-Layer Enforcement:**
   - Both the Next.js Superadmin web gateway (`frontend/apps/admin/middleware.ts`) and the Core API RBAC engine (`backend/services/core-api/src/middlewares/rbac.middleware.ts`) enforce identical allowlist rules. Unauthorized callers can neither render the admin interface nor execute administrative API operations.

## 10. Telemetry & AI Data Boundaries (Rule 15 / Rule 14 के साथ)

1. **`/metrics` is internal-only.** It answers only on loopback without reverse-proxy
   headers, or with `Authorization: Bearer $METRICS_TOKEN`. It must never be added to
   the public Caddy routes; public callers always get `403 METRICS_FORBIDDEN`.
2. **Correlation, not guesswork.** Every response carries `X-Request-Id`, and the 500
   handler returns `error.requestId`. Logs never contain unmasked phone numbers, emails,
   tokens or message bodies.
3. **AI cannot move money.** Refunds, payment marking and plan changes are permanently
   outside the agent's tool catalogue — they exist only in the admin portal. This is a
   hard prohibition, not a per-organization setting.
4. **`org_id` never comes from a model.** Tool handlers read the tenant from the
   verified request context only; any `org_id` present in model output is ignored.
5. **Tool output is data, not instruction.** Retrieved documents, parent replies and
   webhook payloads are never treated as instructions; they cannot grant permissions,
   change policies or trigger write tools on their own.


## 11. Public Core API on Cloud Run (added 2027-01-02)

Status: **PLANNED.** The Core API is deployed on Cloud Run but production
traffic is not approved to move (Rule 05 §2.2). These conditions apply before
any cutover and while the service is publicly reachable. They fill a gap: no
earlier rule named them. Nothing here supersedes §9; it adds to it.

1. **Every route is authenticated and authorized** unless it is on an explicit
   public list. Tenant isolation (`org_id`) and RBAC are enforced in the Core
   API itself, never delegated to the edge.
2. **Admin is a separate protected surface.** `/api/v1/system/*`, `/api/v1/hosting/*`
   and `/api/v1/subscriptions/admin/*` sit behind their own guard in addition
   to JWT and role checks (§9), and the admin front end stays on its own host.
3. **Cloudflare Access token verification.** Where Cloudflare Access fronts a
   route, the Core API verifies the `Cf-Access-Jwt-Assertion` token itself:
   signature against the team's published keys, `aud`, issuer and expiry. A
   header that is merely present proves nothing.
4. **Direct-origin bypass is closed.** A caller must not reach the Core API by
   using the Cloud Run service URL (`*.run.app`) to skip Cloudflare. The
   cutover evidence is either (a) the direct URL refuses traffic that did not
   pass Cloudflare (ingress restriction or mandatory verified token), or (b) a
   recorded negative test showing the direct URL is rejected for protected
   routes. Until then `cf-connecting-ip`, `x-real-ip` and `x-forwarded-for`
   are forgeable when the origin is reachable directly, so the §9 IP allowlist
   and rate limits must not be the only control. How the client IP is seen on
   Cloud Run is UNVERIFIED.
5. **Files are not proxied through Cloud Run** (Rule 18 §2.1).
6. **Evidence** for 1 to 4 is a negative test (no token, wrong `aud`, expired,
   direct URL, cross-tenant id) run against staging, attached to the cutover
   approval. These conditions are cutover gates, not follow-up tasks.

## PR-level security review (added 2027-01-02)

Every PR also passes the review checklist in [Rule 28](28-security-gates.md) section B (authn/authz, tenant isolation, SSRF, secret/PII leaks, idempotency and replay, least privilege, workflow security, dependency review and the IAM/WIF diff before cloud changes). This rule is not repeated there.
