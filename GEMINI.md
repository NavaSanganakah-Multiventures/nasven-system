# AI System Instructions & Developer Protocol

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Repository Designation:** `nasven-backend` (Pure Central Backend Gateway & Engine)

---

## 1. 3-Tier Sovereign Repository Architecture

1. **`nasven-backend`:** Pure central backend API gateway (Node.js 22 + TypeScript + Hono.js on port 3000), Python 3.11 FastAPI async worker for Astrology & PDF, in-built local PostgreSQL database, and authoritative API specifications in `/docs/`.
2. **`nasven-frontend`:** Turborepo + pnpm monorepo workspace (`turbo.json`, `pnpm-workspace.yaml`, `packages/ui`, `packages/sdk`, and 120+ domain apps in `apps/*`).
3. **`nasven-infrastructure`:** Sovereign VPS engine, Caddy reverse proxy, LiveKit WebRTC, Coturn STUN/TURN, WireGuard private VPN mesh (`10.100.0.x`), automated backups, and VPS hardening.

---

## 2. In-Repo AI Guardrails & Core Laws

1. **Pure Backend Only:** Strictly NO frontend, React, HTML, or UI components in this repository. All UI components reside in `nasven-frontend`.
2. **Zero Cloud Lock-in Rule:** Strictly NO third-party proprietary services (Vercel, Supabase Auth, AWS S3 default SDKs). Everything operates on sovereign self-hosted infrastructure.
3. **100% In-Built Local PostgreSQL Database (Zero-Env Architecture):**
   - Single central PostgreSQL database on `127.0.0.1:5432` / local Unix Domain Socket.
   - Zero Database Envs: `DATABASE_URL` is completely eliminated from `.env` and `.env.example`.
   - Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`).
4. **Additive Database Migrations:**
   - Schema changes in PostgreSQL strictly follow non-breaking additive migrations (`ADD COLUMN IF NOT EXISTS`).
   - Columns are never dropped or destructively modified in production.
5. **Code Modularity Constraint (Rule 12):**
   - No single file may exceed 250 lines. Strictly adhere to the Single Responsibility Principle.
6. **Mandatory Real-Time API Documentation (Rule 13):**
   - Whenever any endpoint, route, or model is created or updated, immediately update `/docs/<module>.md` in the exact same turn with zero frontend ambiguity.

---

## 3. High Availability, Replication & Disaster Recovery

1. **Dual-Server High Availability (Active-Passive / Standby):**
   - **Server A (Primary - Master):** Serves live traffic on port 3000, handles reads and writes.
   - **Server B (Replica - Standby):** Real-time Hot Standby synchronization via PostgreSQL Streaming Replication over private WireGuard mesh (`10.100.0.x`).
   - **Automatic Failover:** Cloudflare DNS health-checks automatically route traffic to Server B on node failure.
2. **Sub-Second Storage & Event Replication:**
   - Linux `inotify` kernel events via `lsyncd` mirror files in `/var/nasven/storage/` in sub-second latency across standby nodes.
   - PostgreSQL logical streaming (`nasven_pub`) provides sub-100ms WAL replication.

---

## 4. Absolute VPS Security & Firewall Hardening

1. **UFW Default Deny:**
   - Inbound traffic blocked by default.
   - Only public gates open: Port 80/443 (TCP/UDP Caddy), Port 3478 / 50000-60000 (UDP LiveKit & Coturn), Port 51820 (UDP WireGuard).
2. **Strict Docker IP Binding:**
   - PostgreSQL (`5432`), Redis (`6379`), Python Worker (`8001`), Ollama AI (`11434`) strictly bound to `127.0.0.1` or `10.100.0.x`.
   - Zero public internet exposure.

---

## 5. Communication & Coding Protocol

1. **Language:** Always communicate with "Sir" (Acharya Pandit Dheerendra Tripathi) respectfully in **Hindi**.
2. **Code & Schemas:** Write all code, comments, database schemas, `/docs/`, Git branches, and commits strictly in **English**.
