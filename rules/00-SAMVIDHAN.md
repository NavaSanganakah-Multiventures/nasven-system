# NASVEN SAMVIDHAN — Master Constitution

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**Repository:** `NavaSanganakah-Multiventures/nasven-system` (single sovereign monorepo)

> यह संविधान हमारे सिस्टम का सर्वोच्च नियम-पत्र है। हर व्यक्ति, हर AI agent और हर
> script को पहले यह फ़ाइल और `rules/` की सभी फ़ाइलें पढ़नी होंगी, फिर ही कोई काम
> शुरू करना है। नियम तोड़ना = सिस्टम के विरुद्ध कार्य करना।

---

## 1. Sovereignty (स्वामित्व) — Non-Negotiable

1. **Zero third-party lock-in.** No managed cloud platform (Vercel, Netlify, Supabase,
   Catalyst AppSail, Firebase) may host or control any part of the production stack.
2. Everything runs on our own VPS: API, databases, frontends, certificates, backups.
3. Optional integrations (e.g. Gemini demo, SMTP relay) must fail gracefully when
   unconfigured and must never be a dependency of core functionality.

## 2. Rules Above All (नियम सर्वोपरि)

1. `rules/` is the constitution. No action may contradict it. If a situation is not
   covered, the decision must be added to `rules/` first, then executed.
2. Every agent and developer MUST read `rules/00-SAMVIDHAN.md`, the rule file relevant
   to their task, and the module's `MODULE_GUIDE.md` before touching code.
3. Systematic execution only — no ad-hoc actions on production.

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
| `09-sovereign-cross-module-data-mesh.md` | Sovereign in-database cross-module mesh (zero-copy sync, multi-module orgs) |
| `10-hyper-scale-performance.md` | Hyper-scale performance & billion-record laws (B-Tree RAM bounds, partitioning, async worker) |
| `11-disaster-recovery.md` | Sovereign disaster recovery & encrypted backups (3-2-1 R2 vault, 1-command restore) |
| `12-vedic-enterprise-operating-system.md` | Navasanganakah V-OS (Kal-Znyana Muhurta engine, Triguna psychometrics, Vastu spatial intelligence, Paninian CFG parsing) |
| `13-marketplace-and-extensions-framework.md` | Marketplace & Zero-Impact Extension Framework (WhatsApp, Arattai, Plivo, unified provider adapters) |
| `14-autonomous-agents.md` | AI Staff — autonomy ceiling, tool catalogue, approval classes, kill switch, voice, coding agents |
| `15-observability.md` | Metrics, logs, correlation ids, `/metrics` lockdown, alerts (one stack only) |
| `16-client-portal.md` | Client Portal — native portal module, client-owned third-party exception (GitHub App, client Cloudflare), credential custody, offboarding |
| `17-sovereign-offline-mobile-sync.md` | Sovereign Offline Mobile Architecture & Sync Protocol (monorepo `mobile/apps/`, 100% offline-first, default ON sync with sovereign user air-gap override, delta sync) |

## 4. Enforcement (नियम लागू करना)

1. GitHub **Branch Protection** on `main` (require pull request) — no direct push.
2. CI gates (`ci.yml`): TypeScript, lint, file limits, schema symmetry, integration tests.
3. Production fail-fast: missing secrets, broken DB, invalid TLS = loud failure,
   never a silent fallback.

## 5. Amendment (संशोधन)

Any change to this constitution itself must go through a new branch and a pull
request, exactly like any other change. No rule is above the process.