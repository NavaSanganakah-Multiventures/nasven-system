# NASVEN SOVEREIGN ECOSYSTEM — ENTERPRISE MASTER BLUEPRINT

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Document Classification:** Enterprise Master Blueprint & Strategic Roadmap

---

## 1. 3-Tier Sovereign Repository Architecture (Monorepo Setup)

The Nasven platform operates across three isolated, sovereign monorepos to guarantee maximum scalability, sub-millisecond execution, and total freedom from third-party vendor lock-in:

```text
NASVEN DIGITAL ECOSYSTEM
├── nasven-backend/              [Pure Central Backend Gateway & Engine]
│   ├── services/core-api/       (Node.js 22 + TypeScript + Hono.js on Port 3000)
│   ├── services/heavy-worker/   (Python 3.11 FastAPI Async Worker for Astrology & PDF)
│   ├── shared/database/         (Central Multi-Tenant PostgreSQL Schema & Migrations)
│   └── docs/                    (Authoritative API Specifications - Zero Frontend Guesswork)
│
├── nasven-frontend/             [Turborepo + pnpm Monorepo Workspace]
│   ├── turbo.json               (Monorepo build cache orchestration)
│   ├── pnpm-workspace.yaml      (Workspace package linking)
│   ├── packages/                (Shared UI, Tailwind Config, API SDK Types)
│   └── apps/                    (120+ Independent Next.js Apps: LMS, CRM, Books, Astrology, etc.)
│
└── nasven-infrastructure/       [Sovereign VPS Engine & High-Availability Mesh]
    ├── caddy/                   (Caddyfile Reverse Proxy, Auto-SSL via Cloudflare)
    ├── livekit/                 (Standalone Sovereign WebRTC Media Server for Live Classes)
    ├── coturn/                  (STUN/TURN Media Relay Server)
    ├── mesh-network/            (WireGuard / Tailscale Secure Private VPN Mesh)
    ├── backups/                 (Automated PostgreSQL Dumps & R2 Offsite Sync)
    └── provisioning/            (One-Time VPS Hardening setup-vps.sh, UFW, Fail2ban)
```

---

## 2. In-Repo AI Guardrails & Governance (`GEMINI.md` & `MODULE_GUIDE.md`)

To enable rapid and reliable AI-assisted engineering across Google AI Studio and IDE agents without risk of regression:

1. **Zero Cloud Lock-in Rule:** Strictly no external third-party managed cloud services (Vercel, Supabase Auth, AWS S3 default SDKs) are permitted. Everything runs on our sovereign self-hosted infrastructure.
2. **Strict Module Isolation:** When commanding AI inside `nasven-frontend/apps/<module>/`, the AI must read `MODULE_GUIDE.md` and is strictly prohibited from altering adjacent modules or shared configurations.
3. **Additive Database Migrations:** Schema changes in PostgreSQL strictly follow non-breaking additive migrations (`ADD COLUMN IF NOT EXISTS`).

### Standard AI Prompting Protocol (Google AI Studio & Cursor/Antigravity)
```text
"We are working inside apps/<module>/. Read apps/<module>/MODULE_GUIDE.md and nasven-backend/docs/<module>.md. 
Build the <FeatureName> screen using the shared UI components in packages/ui/. 
Do NOT touch or modify any other module."
```

---

## 3. High Availability, Replication & Disaster Recovery

### 3.1 Dual-Server High Availability (Active-Passive / Standby)
* **Server A (Primary - Master):** Handles all live Write/Read traffic and processes active API requests on port 3000.
* **Server B (Replica - Standby):** Maintains real-time data synchronization via PostgreSQL Streaming Replication (`Hot Standby` mode) over the encrypted WireGuard private network (`10.100.0.x`).
* **Automatic Failover:** Cloudflare DNS health-checks continuously monitor node status, instantly routing traffic to Server B if Server A experiences a failure.

### 3.2 Instant Storage & WAL Replication
* **Kernel Inotify Storage Replication (`lsyncd` daemon):** Uploads to `/var/nasven/storage/` trigger Linux `inotify` kernel events, mirroring files across standby nodes within sub-second latency over encrypted SSH rsync.
* **PostgreSQL Logical Streaming (`nasven_pub`):** Database writes stream WAL events in sub-100ms for continuous data symmetry.

---

## 4. Absolute VPS Security & Firewall Hardening

### 4.1 UFW Default Deny
All incoming ports are strictly blocked by default. Only essential public gates remain open:
* **Port 80 / 443 (TCP/UDP):** Caddy Reverse Proxy (Web Traffic & SSL).
* **Port 3478 / 50000-60000 (UDP):** LiveKit & Coturn WebRTC Media Streaming.
* **Port 51820 (UDP):** WireGuard Private Mesh Inter-Server Tunnel.

### 4.2 Strict Docker IP Binding (Zero Public Exposure)
All internal services are strictly bound to `127.0.0.1` or the WireGuard private IP (`10.100.0.x`). They are 100% invisible to external port scanners:
* PostgreSQL: `127.0.0.1:5432` / `10.100.0.x:5432`
* Redis: `127.0.0.1:6379` / `10.100.0.x:6379`
* Python Worker (Astrology & PDF): `127.0.0.1:8000`
* Ollama / Local AI Engine: `127.0.0.1:11434`

---

## 5. API & Auth Versioning Architecture (`v1`, `v2`, `v3`)

### 5.1 Immutable `/api/v1/` Policy
* Existing endpoints in `/api/v1/*` are never modified with breaking changes. Production clients maintain 100% backward compatibility.
* Major architectural shifts coexist seamlessly via route prefixes:
  ```typescript
  app.route('/api/v1/lms', lmsV1Router);
  app.route('/api/v2/lms', lmsV2Router);
  ```

### 5.2 Auth Evolution Roadmap
1. **Multi-Tenant Organization Switching:** Instant JWT switching across authorized institutions without credential re-entry.
2. **Student & Parent Specialized Portals:**
   - Student PIN Login: Institutional Scholar Number + Date of Birth verification.
   - Parent Mobile OTP: Zero-password mobile OTP verification.
3. **Enterprise Education SSO:** Pre-configured Google Workspace for Education and Microsoft 365 OAuth 2.0 / SAML gateways.
4. **Active Session Governance:** Real-time IP and device tracking with 1-click global session revocation from PostgreSQL `user_sessions`.

---

## 6. Execution Milestones & Next Actions

1. **Milestone 1 (`nasven-infrastructure` Setup):**
   - Initialize GitHub repository `navasanganakah/nasven-infrastructure`.
   - Setup WireGuard mesh, Caddy configs, LiveKit WebRTC, and PostgreSQL replication playbooks.
2. **Milestone 2 (`nasven-frontend` Setup):**
   - Initialize Turborepo + pnpm monorepo with `turbo.json` and `pnpm-workspace.yaml`.
   - Scaffold `packages/ui` and module apps (`apps/lms`, `apps/crm`, `apps/books`, `apps/astrology`).
3. **Milestone 3 (`nasven-backend` Modernization):**
   - Implement organization switcher and student PIN login in `backend/services/core-api/src/modules/auth/`.
   - Maintain real-time documentation in `docs/auth.md`.
