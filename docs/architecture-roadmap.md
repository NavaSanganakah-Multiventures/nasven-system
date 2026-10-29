# NASVEN Multi-Tier Sovereign Architecture Specification

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  

---

## 1. 3-Tier Sovereign Repository Architecture

To guarantee absolute data sovereignty, high availability, and zero cloud vendor lock-in, the Nasven platform operates across three dedicated repositories:

| Repository | Scope & Core Responsibility | Technologies & Topology |
|---|---|---|
| **`nasven-backend`** | Pure Central Headless API Gateway, In-Built PostgreSQL, Async Compute | Node.js 22, TypeScript, Hono.js (Port 3000), Python 3.11 FastAPI (Astrology & PDF), PostgreSQL 17 |
| **`nasven-frontend`** | Turborepo + pnpm Monorepo Workspace (120+ Independent Modular Apps) | Next.js 15, React 19, Tailwind CSS, Turborepo, pnpm workspaces (`packages/ui`, `apps/*`) |
| **`nasven-infrastructure`** | Sovereign VPS Engine, WebRTC Streaming & High-Availability Mesh | Caddy Reverse Proxy, LiveKit Server (Go), Coturn, WireGuard Mesh (10.100.0.x), lsyncd, PostgreSQL Streaming |

---

## 2. In-Repo AI Guardrails & Governance (`GEMINI.md` & `MODULE_GUIDE.md`)

When collaborating with AI models in Google AI Studio or IDE coding agents:
1. **Zero Cloud Lock-in Rule:** Strictly no third-party managed services (Vercel, Supabase Auth, AWS S3 default SDKs). All storage and compute run on sovereign VPS infrastructure.
2. **Strict Module Isolation:** Each domain app in `nasven-frontend/apps/<module>/` contains an authoritative `MODULE_GUIDE.md`. AI is strictly prohibited from modifying adjacent modules or shared configurations without explicit instructions.
3. **Additive Database Migrations:** All PostgreSQL changes strictly use additive migrations (`ADD COLUMN IF NOT EXISTS`). Relational columns are never dropped or destructively modified in production.

---

## 3. High Availability, Replication & Disaster Recovery

### 3.1 Dual-Server Topology (Active-Passive / Hot Standby)
* **Server A (Primary - Master):** Serves active HTTP/REST and WebSocket connections on port 3000. Handles all transaction writes and reads.
* **Server B (Replica - Standby):** Continuously synchronizes via PostgreSQL Streaming Replication (`Hot Standby` mode) over private WireGuard tunnel (`10.100.0.x`).
* **Automated Cloudflare Failover:** Cloudflare DNS health-checks continuously ping Server A. On detection of hardware or network interruption, traffic automatically routes to Server B.

### 3.2 Instant Storage Mirroring
* File uploads to `/var/nasven/storage/` trigger Linux `inotify` kernel events via `lsyncd`, mirroring data to the standby node within sub-second latency.

---

## 4. Absolute VPS Security & Firewall Hardening

### 4.1 UFW Default Deny
All incoming VPS network ports are blocked by default. Only essential public gates remain open:
* **Port 80 / 443 (TCP/UDP):** Caddy Reverse Proxy (Web Traffic & SSL).
* **Port 3478 / 50000-60000 (UDP):** LiveKit & Coturn WebRTC Media Streaming.
* **Port 51820 (UDP):** WireGuard Private Mesh Inter-Server Tunnel.

### 4.2 Docker IP Isolation (Zero External Leakage)
All internal containers and backend services bind strictly to `127.0.0.1` or the WireGuard private subnet (`10.100.0.x`), remaining completely hidden from public port scanning:
* PostgreSQL 17: `127.0.0.1:5432` / `10.100.0.x:5432`
* Redis Cache: `127.0.0.1:6379` / `10.100.0.x:6379`
* Python Worker (Astrology & PDF): `127.0.0.1:8001`
* Ollama / Local AI: `127.0.0.1:11434`

---

## 5. API & Auth Versioning Architecture

### 5.1 Immutable `/api/v1/` Guarantee
* Existing `/api/v1/*` endpoints are never modified with breaking changes.
* Version co-existence: Major redesigns mount alongside existing routes (`/api/v1/lms` and `/api/v2/lms`).

### 5.2 Auth Evolution Roadmap
1. **Multi-Organization Tenant Switching:** Seamless JWT session switching across authorized organizations without re-entering credentials.
2. **Specialized Gateways:**
   - Student PIN Login: Institutional Scholar Number + Date of Birth (DOB).
   - Parent Mobile OTP: Instant mobile OTP verification.
3. **Enterprise Education SSO:** Pre-configured Google Workspace for Education and Microsoft 365 OAuth 2.0 / SAML gateways.
4. **Active Session Governance:** Real-time IP and device tracking with 1-click global revocation.
