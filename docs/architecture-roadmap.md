# Nasven Multi-Tier Architecture & Strategic Roadmap

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  

---

## 1. Multi-Repository Ecosystem Strategy

To ensure linear scalability, high developer velocity, and zero architectural confusion across artificial intelligence sessions and human engineering teams, the Nasven platform operates across three sovereign repositories:

| Repository | Scope & Core Responsibility | Technologies |
|---|---|---|
| **`nasven-backend`** | Pure Central Headless API Gateway, In-Built PostgreSQL, Async Compute | Node.js 20/22, Hono.js, PostgreSQL 17, Python 3.11 FastAPI |
| **`nasven-frontend`** | Modular Domain-Driven Web Applications & Shared UI | Next.js 15, React 19, Tailwind CSS, Lucide, Shadcn UI |
| **`nasven-infrastructure`** | Reverse Proxy, LiveKit WebRTC, Sub-Second Mesh Replication, VPS Hardening | Caddy, LiveKit Server (Go), Coturn, lsyncd, Bash, PostgreSQL Logical Streaming |

---

## 2. Google AI Studio & AI Agent Isolation Protocol

### 2.1 The Context Anchor Standard (`MODULE_GUIDE.md`)
To prevent AI cross-module contamination when developing inside `nasven-frontend`, each domain module contains a strict context specification:
* `frontend/lms/MODULE_GUIDE.md`
* `frontend/crm/MODULE_GUIDE.md`
* `frontend/books/MODULE_GUIDE.md`
* `frontend/desk/MODULE_GUIDE.md`
* `frontend/admin/MODULE_GUIDE.md`

### 2.2 Operational Guidelines for AI
1. **Scope Restriction:** AI modifying one module must never touch or refactor files in adjacent modules.
2. **Authoritative Backend Context:** AI must reference `nasven-backend/docs/<module>.md` for exact endpoints, request schemas, and response types.
3. **Shared UI Reuse:** Universal layout primitives, buttons, modals, and tables reside strictly in `frontend/shared/components/`.

---

## 3. API Versioning & Evolution Protocol

### 3.1 Immutable `/api/v1/` Guarantee
* Existing production APIs in `/api/v1/` must never undergo breaking changes.
* Fields may be added additively, but existing fields, parameters, or response structures must remain intact.

### 3.2 Dual-Version Routing
When major structural paradigm shifts occur, a versioned router is mounted concurrently:
```typescript
app.route('/api/v1/lms', lmsV1Router);
app.route('/api/v2/lms', lmsV2Router);
```
Both versions operate against the same unified PostgreSQL database instance using non-breaking additive schema migrations.

---

## 4. In-House Auth Evolution Roadmap

The Nasven authentication engine (`/api/v1/auth`) evolves along the following roadmap without breaking active sessions:
1. **Multi-Organization Tenant Switching:** Seamless JWT session switching across authorized organizations without re-entering credentials.
2. **Student & Parent Specialized Portals:**
   - Student PIN Login: Institutional Scholar Number + Date of Birth verification.
   - Parent Mobile OTP: Zero-password mobile OTP verification.
3. **Enterprise Education SSO:** Pre-configured Google Workspace for Education and Microsoft 365 OAuth 2.0 / SAML gateways.
4. **Active Session Governance:** Real-time IP and device tracking with 1-click global revocation.
