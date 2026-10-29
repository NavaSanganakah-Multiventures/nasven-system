# AI System Instructions & Developer Protocol

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Repository Designation:** `nasven-system` (Master Sovereign Monorepo)

---

## 1. 3-Tier Sovereign Monorepo Architecture

The entire digital ecosystem is consolidated within this single sovereign monorepo:

1. **`backend/` (Pure Central Backend Gateway & Engine):**
   - Headless API Server: Node.js 22 + TypeScript + Hono.js on port 3000 (`backend/services/core-api`).
   - Async Compute Worker: Python 3.11 FastAPI for Astrology/Ephemeris & PDF (`backend/services/heavy-worker`).
   - In-Built Local PostgreSQL: 100% Zero-Env local database (`backend/shared/database`).
   - Authoritative API Documentation: `/backend/docs/`.
2. **`frontend/` (Turborepo + pnpm Monorepo Workspace):**
   - Workspace Config: `turbo.json`, `pnpm-workspace.yaml`.
   - Shared Packages: `@nasven/ui`, `@nasven/types`, `@nasven/sdk` (`frontend/packages/*`).
   - Modular Domain Apps: 120+ independent apps (`frontend/apps/lms`, `crm`, `books`, `astrology`, etc.).
3. **`infrastructure/` (Sovereign VPS Engine & High-Availability Mesh):**
   - Reverse Proxy: Caddy with Auto-SSL (`infrastructure/caddy/Caddyfile`).
   - Sovereign WebRTC: LiveKit Server (`infrastructure/livekit/livekit.yaml`).
   - Media Relay: Coturn STUN/TURN (`infrastructure/coturn/turnserver.conf`).
   - Private Mesh: WireGuard 10.100.0.x (`infrastructure/mesh-network/wireguard.conf`).
   - Provisioning & Scripts: One-Time VPS Hardening (`infrastructure/scripts/`).

---

## 2. In-Repo AI Guardrails & Core Laws

1. **Strict Directory Scoping:**
   - AI working in `backend/` must keep it 100% pure backend (strictly zero UI components).
   - AI working in `frontend/apps/<module>/` must read `MODULE_GUIDE.md` and never touch adjacent apps.
2. **Zero Cloud Lock-in Rule:** Strictly NO third-party proprietary services (Vercel, Supabase Auth, AWS S3 default SDKs). Everything operates on sovereign self-hosted infrastructure.
3. **100% In-Built Local PostgreSQL Database (Zero-Env Architecture):**
   - Single central PostgreSQL database on `127.0.0.1:5432` / local Unix Domain Socket.
   - Zero Database Envs: `DATABASE_URL` is completely eliminated from `.env` and `.env.example`.
   - Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`).
4. **Additive Database Migrations:**
   - Schema changes in PostgreSQL strictly follow non-breaking additive migrations (`ADD COLUMN IF NOT EXISTS`).
5. **Code Modularity Constraint (Rule 12):**
   - No single file may exceed 250 lines. Strictly adhere to the Single Responsibility Principle.

---

## 3. Communication & Coding Protocol

1. **Language:** Always communicate with "Sir" (Acharya Pandit Dheerendra Tripathi) respectfully in **Hindi**.
2. **Code & Schemas:** Write all code, comments, database schemas, `/docs/`, Git branches, and commits strictly in **English**.
