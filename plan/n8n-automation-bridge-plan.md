# n8n Automation Bridge — Plan (PARTIAL, Slice 1)

**Status:** PARTIAL — core-api bridge is this PR; n8n container + `n8n_db` is the next slice.
**Branch:** `feat/n8n-automation-bridge` (from `origin/main`, Rule 01)

## Decision (Director instruction)

- सारे users का access और सारे calls सिर्फ़ core-api से handle होंगे।
- n8n को `nasven_db` का direct access नहीं, बाहरी provider credentials नहीं।
- n8n अपनी अलग database (`n8n_db`, उसी Neon PostgreSQL server पर) रखेगा — अगला slice।
- Client data का मालिक सिर्फ़ core-api है; n8n data store नहीं करेगा, API से live माँगेगा।

## Rules checked

| Rule | लागू point |
|---|---|
| 01 Branching | नया branch `origin/main` से, conventional commits, PR से merge |
| 02 Security | `org_id` सिर्फ़ JWT/API-key से; body का org_id ignore; Caddy ही public gateway; superadmin routes OWNER+IP guard |
| 04 Migrations | Additive only, नया numbered migration, `schema.sql` mirror अनिवार्य, हर tenant table में `org_id` + composite index |
| 06 Code quality | Rule 12: हर TS file < 250 lines; `tsc --noEmit` + lint; docs/README उसी PR में; status label PARTIAL |
| 22 Version | PR से पहले `flutter/astrology-app/pubspec.yaml` bump (alag chore commit) |

Migration number: `0087` — `0086` open PR #584 (`feat/session-policy-p0`) में लिया हुआ है,
इसलिए Rule 04 §6.2 के तहत यह gap migration header में document किया गया है।

## Slice 1 — इस PR में (backend bridge)

1. **DB:** migration `0087_automation_n8n_bridge.sql`
   - `automation_workflows` — org registry (name, trigger_event, n8n_workflow_id, webhook/api_key refs, is_active)
   - `automation_executions` — core-api audit mirror, `UNIQUE(org_id, idempotency_key)`
   - `event_outbox` reuse (migration 0036 से मौजूद) — नया outbox table नहीं
   - `backend/shared/database/schema.sql` mirror + `verify-database-schema.ts` lists
2. **Types:** `ApiKeyScope` में `automation:read` / `automation:write`; automation records
3. **Service** (`automation.service.ts`): list/create/enable/disable workflows,
   list executions, `recordCallback` — `ON CONFLICT (org_id, idempotency_key) DO NOTHING`,
   duplicate पर existing row के साथ `duplicate: true`
4. **Controller + Routes** (`/api/v1/integrations/automation/*`):
   - JWT + RBAC(OWNER, ADMIN): `GET/POST /workflows`, `POST /workflows/:id/enable|disable`, `GET /executions`
   - API-key (`automation:write`): `POST /callback` — n8n केवल यही call करेगा
5. **Test:** `backend/tests/test-automation-n8n-bridge.ts` (mock DB, `NODE_ENV=test`,
   `test-client-work.ts` pattern) + `ci.yml` step
6. **Docs:** `backend/docs/integrations.md` §2.10 + root `README.md` bullets (PARTIAL)
7. **Version bump:** `0.6.0+6` → `0.7.0+7` (alag `chore(app)` commit)

## Verification

```bash
npm run build:node        # tsc --noEmit
npm run ci:check-limits   # Rule 12
NODE_ENV=test npx tsx backend/tests/test-automation-n8n-bridge.ts
# CI: database-schema-integrity job (run-migrations + ci:verify-db on Postgres 17)
```

## Rollback

- Code: PR revert (routes additive हैं, mount एक line का है)।
- DB: tables additive/orphan harmless हैं; ज़रूरत पर
  `DROP TABLE automation_executions, automation_workflows;` + schema mirror revert।

## अगला slice (इस PR से बाहर)

- `docker-compose.yml` में `n8n` service (profile `automation`, loopback `5678`)
- उसी Neon server पर अलग `n8n_db` + `.env.example` (`N8N_*`)
- `workflow.nasven.com` hosting-panel entry + cert (Caddy)
- `event_outbox` → n8n webhook trigger dispatch (handler के साथ)
- Admin panel में "Automation" link
