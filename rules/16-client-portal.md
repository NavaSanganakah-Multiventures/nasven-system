# Rule 16 — Client Portal & Client-Owned Third-Party Access (क्लाइंट पोर्टल एवं बाहरी पहुँच संविधान)

> **Status: DEPRECATED** — Legacy `portal` frontend (`frontend/apps/portal`), backend module (`modules/portal`), `admin` portal views, and `portal_*` database tables are scheduled for phased removal across **Phases D1–D4** (`Rule 20 §4.2`, `plan/non-vedic-decommissioning-plan.md`). Core platform infrastructure domains continue under `modules/hosting` and `Rule 03`. Archive this file after **D4**.

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN
**Director:** Acharya Pandit Dheerendra Tripathi ("Sir")
**Source blueprint:** `NASVEN-ARCH-PORTAL-v2.0` (Director-approved, 11 November 2026)

> **मूल नियम:** क्लाइंट पोर्टल हमारा ही मॉड्यूल है, किसी बाहरी प्लेटफ़ॉर्म पर नहीं।
> जो चीज़ क्लाइंट की संपत्ति है — उसका रेपो, उसका डोमेन, उसका Cloudflare खाता —
> केवल वही बाहर रह सकती है। हमारा बैकएंड, हमारा डेटाबेस, हमारा एडमिन कंसोल
> हमेशा हमारे VPS पर रहेगा।

This rule exists because Rule 00 §2.1 forbids executing a case that `rules/` does not
cover. The Client Portal holds third-party client credentials and writes into
client-owned accounts, which Rules 00–15 did not describe. That gap is closed here,
before any portal code is merged.

---

## 1. Scope & Placement (कहाँ रहेगा)

1. The Client Portal is a **native core module** of this monorepo at
   `backend/services/core-api/src/modules/portal/`. It is **not** a separate project,
   and it runs on no managed platform (no Cloudflare Workers/D1, no Supabase, no
   Vercel, no Catalyst AppSail).
2. Portal backend, database tables, admin console and audit trail live on our own
   Linux VPS, on the in-built PostgreSQL at `127.0.0.1:5432`, behind the Hono Core
   API gateway and Caddy.
3. A client is modelled as an organization with `org_type = 'CLIENT'`. Every portal
   table carries `org_id UUID NOT NULL` and a composite index
   `INDEX (org_id, created_at DESC)` (Rule 10 §1).

## 2. The Client-Owned Exception (अपवाद की सीमा) — the only permitted third-party surface

1. **Permitted outside our VPS** — and only these:
   1. A **client-owned GitHub repository** that the portal creates or writes to,
      through our own GitHub App installation.
   2. A **client-owned Cloudflare account**: Pages projects, DNS zone records and
      Origin CA certificates for the client's own domain.
   3. A **client-owned payment/communication account** (Razorpay, Cashfree,
      WhatsApp Business, Plivo, Fast2SMS, SMTP) whose credentials the client gives
      us to operate on their behalf.
2. **Never permitted outside our VPS:**
   1. Our own production stack — API, databases, admin console, LMS/Books/CRM/Desk/
      Astrology/Yagya modules, storage vault, backups.
   2. Any client's *business data* (students, invoices, leads, tickets, horoscopes).
      That data lives only in our PostgreSQL. Third-party services receive a message
      payload, never a copy of the database.
   3. A second identity store. One users table, one auth engine (Rule 02 §4).
3. This exception is **narrow and named**. A new third-party surface is not covered by
   "it is like Cloudflare" — it needs an amendment to this rule first (Rule 00 §2.1).
4. The exception never weakens Rule 00 for our own stack: if the client's Cloudflare
   account disappears tomorrow, our platform must keep running.

## 3. Credential Custody (क्रेडेंशियल कस्टडी)

1. Every client credential is encrypted **application-side** with AES-256-GCM before
   it touches a table: per-row `secret_iv`, a `key_version` column for rotation, and
   ciphertext in `portal_connections.secret_ciphertext`.
2. The master key (`PORTAL_ENCRYPTION_KEY`, 256-bit, `openssl rand -hex 32`) lives
   only in the root-owned VPS `.env` (`chmod 600`). It never enters git, docs, chat,
   logs, job messages, error stacks, audit metadata or an API response body.
3. Missing or weak key in production = the process refuses to start (Rule 02 §1.3,
   fail-fast). No default key, no silent fallback, no `|| true`.
4. **GitHub:** we register our own GitHub App. Only the immutable `installation_id`
   is stored. Installation access tokens are minted on demand with a **1-hour TTL**
   and never persisted. A client revoking access = uninstalling the app, which ends
   our access immediately.
5. **Cloudflare:** tokens are scoped to Pages + D1 + DNS edit for that one zone.
   Never a global account token.
6. Rotation is one command per credential and records a new `key_version`; the
   `portal.rotate_connection` AI tool may only *request* it (Rule 14 §5).

## 4. Offboarding & Cryptographic Shredding (विदाई)

1. `POST /api/v1/portal/clients/:id/offboard` overwrites the credential ciphertext,
   deletes deploy keys, purges webhooks, writes one final immutable audit record and
   severs every integration row for that `org_id`.
2. Offboarding is **irreversible** and **human-only** — the Director. It is forbidden
   to every AI agent, at every autonomy level, including `FULL`
   (`portal.offboard_client`, Rule 14 §5 and §10).
3. Client business data is **not** deleted by offboarding; it follows the documented
   retention and export procedure, because statutory records (invoices, TC,
   certificates) must survive (Rule 09, Rule 11).

## 5. AI Boundaries (एजेंट की सीमा)

1. Every portal capability the AI Staff may use is registered in
   `modules/ai-staff/policy.catalog.ts` with `kind`, `maxAutonomy` and
   `supportsDryRun`. A tool name outside that catalogue is rejected (Rule 14 §3).
2. `portal.*` **read** tools may run at `AUTO` and are ledgered on every call.
3. `portal.*` **write** tools (create project, deploy, apply migrations, backup,
   rotate) run at `APPROVE` with dry-run; deploy must show the exact Git commit SHA
   before a human confirms.
4. `portal.offboard_client` is `FULL (Human Only)` — meaning: not for agents.
5. `org_id` always comes from the request context, never from model output
   (Rule 14 §3.4).

## 6. Audit & Observability (अभिलेख)

1. Every portal action — human or agent — writes to `portal_audit_log`
   (`actor`, `actor_type` = `HUMAN` | `AGENT`, `action`, `target`, `meta_jsonb`) and
   every job writes to `portal_runs`.
2. Audit rows are append-only: no `UPDATE`, no `DELETE` on `portal_audit_log`.
3. Correlation ids, structured logs and the locked `/metrics` endpoint follow
   Rule 15. A portal job that fails must be visible in `portal_runs` with its error —
   never swallowed.

## 7. Deploy Discipline for Client Projects (क्लाइंट डिप्लॉय)

1. Client deliverables are built with their own package, never from the repo root
   (Rule 05 §4).
2. Our VPS deploys only from `main` (Rule 01 §3). A client project's deploy is a
   portal job with its own run record; it never pulls a feature branch of this repo
   onto our production.
3. Migrations applied to a client database are additive and version-tracked
   (Rule 04). `portal.apply_migrations` shows the pending files before running them.

## 8. Status Honesty (सच बोलने का नियम)

1. Portal documents and PRs carry **IMPLEMENTED / PARTIAL / PLANNED** labels
   (Rule 06 §4.5). A portal capability is not "done" until code and test exist.
2. `backend/docs/portal.md` is updated in the same PR that changes the API.

## 9. Amendment (संशोधन)

1. Any change to this rule follows Rule 00 §5: a new branch, a pull request, and the
   Director's approval. No exception is granted in chat, in a commit message, or by
   an AI agent.
