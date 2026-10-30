# Rule 05 — Deployment & Releases (डिप्लॉय अनुशासन)

## 1. Release Source

1. Production VPS deploys **only from `main`** (rule 01). Feature branches never
   touch the VPS.
2. CI (`deploy-vps.yml`) may auto-deploy from main; manual deploys use
   `infrastructure/scripts/auto-deploy.sh`.

## 2. Fixed Deploy Sequence

```
git pull --ff-only origin main   (कभी reset --hard नहीं)
npm install --legacy-peer-deps
migrate-db.sh                    (version-tracked, atomic)
run-scripts.sh                   (unapplied system scripts)
[frontend builds if changed]     (npm --prefix frontend/apps/<app> run build)
pm2 restart <process> && pm2 save
curl health check                (fail = loud error)
```

1. `git reset --hard` on the VPS is FORBIDDEN — local VPS state may only be
   discarded through an explicit, approved procedure.
2. Every deploy ends with the API health check (`/health` must be 200/UP).
3. A failed step aborts the deploy with a visible error — no `|| true` masking.

## 3. Zero-Downtime & Rollback

1. API restarts under PM2 are rolling per-process; DB migrations must be
   backward-compatible (additive) so old code keeps working during rollout.
2. Rollback = redeploy the previous `main` commit (git revert/revert-PR),
   then re-run migrations only if the new migration is reversible by design.
3. Before switching traffic between VPS nodes: verify health on the target
   (`vps-verify-sync.ts`), then update Cloudflare DNS — never blind.

## 4. Frontend Deploys

1. Build each app with its own package (`npm --prefix frontend/apps/<app>`),
   never from the repo root.
2. Static apps (nasven-site): `next build` → `out/` → served by `server.js`.
3. Server apps (admin/lms/crm/navasanganakah-site): standalone/`next start`
   on their fixed internal ports (rule 03).

## 5. Release Communication

1. Merged PRs must describe what changed and what to verify in production.
2. Breaking/risky changes are announced before merge; rollback path is stated
   in the PR description.