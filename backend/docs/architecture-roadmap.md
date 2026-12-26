# NASVEN Architecture Roadmap and Evidence Boundary

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  


---

**Lifecycle:** `POLICY / REFERENCE` (not a shipped-feature SLA).  
**Status (2026-12-26 IST):** Current architecture policy and source inventory, not a live infrastructure certification. The previous three-repository/dual-server roadmap is preserved in the [immutable historical snapshot](https://github.com/NavaSanganakah-Multiventures/nasven-system/blob/746bd852e8d1bc87d0b830666e8e623ff53d067c/backend/docs/architecture-roadmap.md). Its topology and absolute guarantees are historical design proposals, not current deployment or performance evidence.

## 1. Mission and current source boundaries

NASVEN's approved direction is AI and Deep Technology Research & Innovation: original engineering, research and product development, with Vedic Science and Indian Knowledge Systems as a continuing original research pillar (Rules 00, 12 and 20). Keep research hypotheses, prototypes, validated implementations and live outcomes separate.

The repository constitution specifies a single sovereign monorepo. The current tracked source boundaries at the 26 December verification baseline `708eba6156c27a36e6d004a65b9c1a1bfcb6774c` are:

| Boundary | Source evidence | Scope |
|---|---|---|
| Core backend | `backend/services/core-api` | Node/TypeScript API service; domain modules under its source tree |
| Heavy compute | `backend/services/heavy-worker` | Python worker and a separately packaged LangGraph Cowork component |
| Data | `backend/shared/database` | PostgreSQL schema, migration history and index definitions |
| Web products | `frontend/apps` | Independently manifest-backed web products; not a claim of 120+ active apps |
| Shared web packages | `frontend/packages` | SDK, types and UI |
| Deployment definitions | `infrastructure`, root Docker Compose, and `.github/workflows` | Configuration and CI evidence; not proof of infrastructure ownership or live state |

The inventory excludes Flutter and separate model development; source presence is not a feature delivery claim.

## 2. Approved runtime direction

Rules 00, 05 and 18 define the current backend policy as a VPS Docker Compose stack with external Neon PostgreSQL. The source supports local storage by default and optional Cloudflare R2; deployed selection is not established by this inventory. Web products use Cloudflare Workers (OpenNext or static assets), not a VPS web frontend or Cloudflare Pages. The former backend Worker path is retained for legacy compatibility, not an active production backend; Cloud Run is not the approved production topology. Verify actual deployed configuration separately before migration or cost planning.

The independently packaged Cowork LangGraph component has a separate [Oracle VPS deployment workflow](https://github.com/NavaSanganakah-Multiventures/nasven-system/blob/708eba6156c27a36e6d004a65b9c1a1bfcb6774c/.github/workflows/deploy-cowork.yml). Its [26 December release run](https://github.com/NavaSanganakah-Multiventures/nasven-system/actions/runs/51904258979) reported service deployment and Core API link checks successful. This evidence does not establish model availability, a successful customer chat, or any relocation of the general Core API or database.

Sovereignty means portable source, data and operational control, not a prohibition on managed providers. Portability is an engineering objective with explicit verification gates, not a guaranteed zero-cost or zero-rewrite migration in every workload.

## 3. Operational and release evidence

- Source governance: `rules/00-SAMVIDHAN.md`, `rules/05-deployment.md`, `rules/08-ai-governance.md`, `rules/18-runtime-portability.md` and `rules/20-corporate-compliance-and-vedic-iks.md`.
- Documentation and review: use each available module guide and the dated Phase 0 audits; missing guides and incomplete verification are gaps, not evidence of completeness.
- Database and release changes follow the current migration and safeguard rules, not old blanket commitments. CI and isolated tests must be checked at the relevant commit. An existing workflow or successful check does not certify a production deployment.
- High availability, backup/restore readiness, latency, capacity, portability, and security outcomes require appropriate measurements and controlled verification. This roadmap claims none of those outcomes without evidence.

For the active documentation portal, edit the canonical files in `backend/docs/`; generated portal copies are not editing sources. The old roadmap remains available as the historical snapshot linked above.
