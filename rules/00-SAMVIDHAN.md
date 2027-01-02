# NASVEN SAMVIDHAN — Master Constitution

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**Repository:** `NavaSanganakah-Multiventures/nasven-system` (single sovereign monorepo)

> यह संविधान हमारे सिस्टम का सर्वोच्च नियम-पत्र है। हर व्यक्ति, हर AI agent और हर
> script को पहले यह फ़ाइल और `rules/` की सभी फ़ाइलें पढ़नी होंगी, फिर ही कोई काम
> शुरू करना है। नियम तोड़ना = सिस्टम के विरुद्ध कार्य करना।

---

## 0. Research & Product Mission (अनुसंधान एवं उत्पाद निर्माण)

1. NASVEN's approved strategic direction (2026-12-23) is an AI and Deep Technology Research & Innovation Company: original research, engineering and product development are primary; Indian Knowledge Systems (IKS), including Vedic studies and computational sciences, remain a core, continuing research pillar.
2. Natural Intelligence + Artificial Intelligence means human expertise, judgement, ethical reasoning and source-grounded knowledge working with AI for analysis, research and practical products. Human oversight remains mandatory; cultural or philosophical sources are not automatic scientific proof.
3. General AI and deep-technology research beyond IKS is permitted within Rule 20, without reinstating retired legacy SaaS modules or relaxing existing legal, security, portability or deployment requirements.
4. Public and funding claims must reflect the verified state of each capability, with research hypotheses, prototypes, tested implementations and production results distinguished (Rules 06, 08, 12 and 20).

## 1. Sovereignty (स्वामित्व) — Non-Negotiable

1. **Zero lock-in, not zero vendor.** The rule was never "run on iron"; it is
   "we can leave in a day". Any host is acceptable only if the same code runs on
   our own VPS with a configuration change and no rewrite (Rule 18).
2. **Primary runtime (08-12-2026 direction):** our own Linux VPS runs the
   backend as a **Docker Compose** stack (`api`, `heavy-worker`, `migrate`,
   `caddy`, `cloudflared`) from `server.ts` (`RUNTIME=node-vps`). The database is
   **external Neon PostgreSQL** supplied through `DATABASE_URL`; the VPS does not
   host a production PostgreSQL. Storage stays on the VPS disk vault by default
   (Cloudflare R2 is opt-in via `STORAGE_DRIVER`). The backend Cloudflare Worker
   (`worker.ts`) is **retired** (manual-only legacy, no production domain, no
   cron); ~~Google Cloud Run is not used in production~~ (**superseded
   2027-01-02**, see the amendment under this item). **Every frontend** is
   deployed to **Cloudflare Workers** (OpenNext for Next.js apps,
   static-assets Worker for Vite/static apps) — **Cloudflare Pages is banned**
   for this repo's frontends, and no frontend is built, served or
   process-managed on the VPS. Enforced by CI (`check-frontend-topology.ts`,
   Rule 05 §4).

   **Amendment 2027-01-02 (Director; full record in
   `infrastructure/SERVICE-MAP.md` §6, gates in Rule 05 §2.2).** The target is
   managed-first with staged gates. The Core API (`nasven-core-api`, Cloud
   Run, asia-south1) is deployed and smoke-tested (**Tested**). **Production
   traffic was last known to be on the VPS (UNVERIFIED today, SERVICE-MAP §1); it does not move** until the Director approves cutover;
   nothing here says production is on Cloud Run. Routing: Cloud Run for the
   Core API and heavy work; Catalyst AppSail only for short, stateless Python/
   Node tasks that pass the service-map criteria and Director approval; Catalyst
   QuickML only for our own AI behind a default-OFF flag with Gemini fallback.
   AWS Lambda stays banned for production application, API and worker compute;
   Firebase Functions and Vercel stay banned. **AWS exception (Director, 2027-01-02).** AWS Lambda, EventBridge, SNS and S3 may be used only for a separate, approved backup verification and alert role, never for production application, API, Core or worker compute and never as a duplicate of another platform's work. The exception is a direction, not a permission: each resource needs its own approval (Rule 28 B gate 5), a backup writer identity separate from the restore identity, and budget proof (Rule 11 §6). Zero lock-in
   (item 1) and Rule 18 portability are unchanged. Supersedes the "Cloud Run is
   not used in production" sentence only, and narrows the Lambda ban only as
   stated in the AWS exception.
3. **The database is PostgreSQL everywhere.** Same SQL, same `$1`
   placeholders, same additive migrations. Changing dialect is a lock-in decision
   and needs a written Director approval.
4. **Owned or controlled always:** domain names, DNS, source code, database
   dumps, certificates. These never live only inside a vendor's dashboard.
5. What the API container does not run stays on the VPS and is reached over HTTP
   only: LiveKit/coturn media, the Caddy hosting panel, `pg_dump` backups, and
   native Linux WeasyPrint heavy worker tasks. *(Amended 2027-01-02: this is
   the current dependency boundary, not a permanent requirement; see Rule 18 §6
   and Rule 05 §2.2.)*
6. Optional integrations (e.g. Gemini demo, SMTP relay) must fail gracefully when
   unconfigured and must never be a dependency of core functionality.

## 2. Rules Above All (नियम सर्वोपरि)

1. `rules/` is the constitution. No action may contradict it. If a situation is not
   covered, the decision must be added to `rules/` first, then executed.
2. Every agent and developer MUST read `rules/00-SAMVIDHAN.md`, the rule file relevant
   to their task, and the module's `MODULE_GUIDE.md` before touching code.
3. Systematic execution only — no ad-hoc actions on production.
4. **Stop-and-inform law:** if a task contradicts these rules, matches no rule, or is
   unclear in any part — make **no changes** and inform the Director (Sir) first.
   Never improvise around the constitution or quietly decide on Sir's behalf.

## 3. Rule Files (पढ़ने का क्रम)

| File | Topic |
| ---- | ----- |
| `01-branching-and-git.md` | Branch workflow — **direct work on main is FORBIDDEN** |
| `02-security.md` | Security constitution (universal single users table, least privilege, TLS, superadmin IP allowlist) |
| `03-infrastructure-vps.md` | VPS, Caddy, ports, hosting panel |
| `04-database-migrations.md` | Additive migrations, immutability |
| `05-deployment.md` | Deploy and release discipline |
| `06-code-quality.md` | Rule 12, type/lint gates, module isolation |
| `07-secrets-and-env.md` | Secret lifecycle (create, store, rotate) |
| `08-ai-governance.md` | AI/agent guardrails |
| `09-sovereign-cross-module-data-mesh.md` | Sovereign Vedic Core & Platform Data Mesh (decoupling legacy SaaS into unified Vedic & Core PostgreSQL tables) |
| `10-hyper-scale-performance.md` | Hyper-scale performance & billion-record laws (B-Tree RAM bounds, partitioning, async worker) |
| `11-disaster-recovery.md` | Sovereign disaster recovery & encrypted backups (3-2-1 R2 vault, 1-command restore) |
| `12-vedic-enterprise-operating-system.md` | Vedic Knowledge, Upanishads, Shad-Darshana & V-OS (Jyotish, Panchakosha/Triguna, Vastu, Paninian CFG & Cultural Integrity) |
| `15-observability.md` | Metrics, logs, correlation ids, `/metrics` lockdown, alerts (one stack only) |
| `17-sovereign-offline-mobile-sync.md` | Sovereign Offline Mobile Architecture & Sync Protocol (`astrology_offline`, 100% offline-first, AES-256-GCM, delta sync) |
| `18-runtime-portability.md` | Dual Runtime & Portability (`workers` and `node-vps`, adapter boundary under `core/adapters/`, Python/PDF & Next.js portability) |
| `19-no-secrets-in-repo.md` | No secrets in git history, secret scan rules, rotation & allowlist policy |
| `20-corporate-compliance-and-vedic-iks.md` | Corporate Registration (`OPC` + `NIC 62011` + `DPIIT`), Disclaimers, AI & Deep Technology Research, Vedic IKS and Legacy SaaS Decommissioning |
| `21-release-notes-and-changelogs.md` | User-facing release notes (Hindi + English, emoji bullets, ≤500 chars) on every Play upload — closed testing and production alike |
| `22-website-security-performance-checklist.md` | Website Security & Performance 100-point checklist (Top 50 must-have security checks + Top 50 performance anti-patterns) — pre-ship audit for every web change |
| `24-github-actions-secrets-mandatory.md` | All secrets live ONLY in GitHub repository secrets (single source of truth); registered Required/Optional inventory, `VPS_*`/`GCP_*`/`ORACLE_*` module naming, audit workflow enforcement |
| `25-ui-design-system.md` | UI Design System & Sovereign Frontend Architecture — `@nasven/ui` single source of truth (`frontend/packages/ui`), three shells (Sovereign Portal / Karya-Kshetra Workspace / Shastra Docs), Rule 20 in-UI compliance, mandatory agent frontend execution protocol. Architecture summary: `DESIGN_ARCHITECTURE.md`; token values: `frontend/DESIGN.md` §3 |
| `26-production-readiness-5-pillars.md` | Production readiness checklist — performance, security, reliability, UX, and scale |
| `27-api-versioning-and-contracts.md` | API major-version compatibility, breaking-change workflow, deprecation/sunset, and canonical documentation duties |

### Archived rules (`rules/archive/`, Phase D4)

Non-active historical records. They are retained for audit only and MUST NOT be
used as authority for new work:

| File | Former topic | Successor |
| ---- | ------------ | --------- |
| `archive/13-marketplace-and-extensions-framework.md` | Legacy Marketplace & Extensions | `08-ai-governance.md`, `12-vedic-enterprise-operating-system.md` |
| `archive/14-autonomous-agents.md` | Legacy runtime AI Staff | `08-ai-governance.md` §2.3–2.4, `06-code-quality.md` |
| `archive/16-client-portal.md` | Legacy Client Portal | `03-infrastructure-vps.md`, `17-sovereign-offline-mobile-sync.md` |

## 4. Enforcement (नियम लागू करना)

See [Rule 28](28-security-gates.md) for workflow checks and required main status checks (PARTIAL).

1. GitHub **Branch Protection** on `main` (require pull request) — no direct push.
2. CI gates (`ci.yml`): TypeScript, lint, file limits, schema symmetry, integration tests.
3. Production fail-fast: missing secrets, broken DB, invalid TLS = loud failure,
   never a silent fallback.

## 5. Amendment (संशोधन)

Any change to this constitution itself must go through a new branch and a pull
request, exactly like any other change. No rule is above the process.