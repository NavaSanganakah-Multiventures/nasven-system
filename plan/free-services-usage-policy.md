# Free Services Usage Policy (AWS/GCP/Other)

**Date:** 2026-12-12  
**Status:** Active guidance for agents and operators  
**Applies to:** Nasven system (`nasven-system` monorepo + production ops)

## 1) Core Decision (Non-Negotiable)

- **Primary production system remains unchanged:**
  - Backend: AWS Lightsail VPS (Docker Compose stack)
  - Database: Neon PostgreSQL (`DATABASE_URL`)
  - Frontend: Cloudflare Workers only
- **No free/external service may be mixed into the core Nasven production flow.**
- Free services are allowed only when they are:
  1. **External ops/monitoring helpers**, or
  2. **Completely separate projects/experiments**.

## 2) Allowed (Safe Use)

### A. External Ops / Monitoring / Management (Recommended)
Use free GCP/AWS services only outside the core app path:

- Uptime/health checks (`/health`, frontend, DB connectivity checks)
- Alerts (Telegram/Discord/email/SNS)
- Light self-hosted GitHub Actions runner (light jobs only)
- WireGuard/jump host/admin access
- Small cron jobs (ping, cleanup reminders, reporting)
- Encrypted backup copies (secondary/offsite)

**Rule:** If the helper service goes down, **Nasven production must keep working**.

### B. Separate Projects / Experiments
Free services may be used for new POCs/projects only when:

- Separate repo/workspace
- Separate secrets/accounts/credentials
- Separate deploy/domain/runtime
- No direct dependency on Nasven production DB/API/secrets
- No vendor-specific code added to Nasven core

## 3) Not Allowed (Do Not Do)

- Do not move production backend off Lightsail.
- Do not run a second parallel production backend.
- Do not add/replace Neon with another production DB.
- Do not deploy frontends outside Cloudflare Workers (Cloudflare Pages also banned by repo rules).
- Do not add vendor-specific runtime logic into core app code.
- Do not store secrets in repo or spread prod secrets into random free services.
- Do not run heavy workloads on free GCP e2-micro (Flutter/Android builds, heavy Docker builds, full heavy CI).

## 4) GCP Free VPS (e2-micro) - Approved Role

Use as **helper/ops node only**:

- Light monitoring + alerts
- Light GitHub runner jobs (safe/light workflows)
- WireGuard/jump host
- Small cron/backup helper tasks

Do **not** use as primary app server or heavy CI/build machine.

## 5) Agent Checklist (Before Using Any Free Service)

An agent must answer **YES** to all:

1. Will Nasven production continue normally if this service is removed?
2. Is this outside core request path (no prod dependency)?
3. Are secrets isolated and not stored in repo?
4. Does this follow existing rules (`rules/00`, `03`, `05`, `07`, `18`, `19`)?
5. Is the blast radius small and reversible?

If any answer is **NO** → do not implement. Inform the Director (Sir) first.

## 6) Default Recommendation

- Keep **Lightsail + Neon + Cloudflare Workers** as the only production stack.
- Use free services for **monitoring/ops help** or **separate projects** only.
- Prefer simple, reversible, no-lock-in setups.
