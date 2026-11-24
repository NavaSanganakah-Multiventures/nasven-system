# Rule 05 — Deployment & Releases (डिप्लॉय अनुशासन)

## 1. Release Source

1. Both runtimes deploy **only from `main`** (rule 01). Feature branches never
   touch production — neither the VPS nor the Worker.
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

## 2.1 Workers Deploy Sequence (primary runtime)

```
gh pr merge (Director only)  →  main
npx wrangler deploy -c infrastructure/cloudflare/wrangler.jsonc
curl https://api.nasven.com/health   (must be 200/UP)
```

1. Migrations are **not** run by the Worker. They run from CI against Neon
   (`ci:run-migrations`) before the deploy, additive only (rule 04).
2. `wrangler deploy --dry-run` must pass on the PR before merge — it is the
   portability gate of rule 18.
3. Secrets are set with `wrangler secret put`, never committed, never in `vars`.

## 3. Zero-Downtime & Rollback

1. API restarts under PM2 are rolling per-process; DB migrations must be
   backward-compatible (additive) so old code keeps working during rollout.
2. Rollback = redeploy the previous `main` commit (git revert/revert-PR),
   then re-run migrations only if the new migration is reversible by design.
   On Workers, `wrangler rollback` restores the previous version instantly.
   Cross-runtime rollback is a DNS record: point `api.nasven.com` back to the
   VPS IP. Target: under 5 minutes, no code revert.
3. Before switching traffic between VPS nodes: verify health on the target
   (`vps-verify-sync.ts`), then update Cloudflare DNS — never blind.

## 4. Frontend Deploys

1. Build each app with its own package (`npm --prefix frontend/apps/<app>`),
   never from the repo root.
2. **Static app — `nasven-site` only:** `next build` → `out/` → served by
   `server.js`. No other app may set `output: 'export'`.
3. **Dynamic apps — every other app, including `navasanganakah-site`:** rendered
   by a real Next.js server, never a static export. On Workers that is
   `npx opennextjs-cloudflare build` → `.open-next/worker.js`; on the VPS it is
   `next build` standalone → `next start` on the app's fixed internal port
   (rule 03). Same source, two build commands, no code difference (Rule 18 §5.6).
4. Public pages follow Rule 19 for indexing, freshness and the two traffic tracks.
5. A PR that changes an app's rendering mode states the reason and the rollback
   in its body. Rollback for a rendering change is reverting the commit and
   redeploying — never a manual fix on the host.

## 5. Release Communication

1. Merged PRs must describe what changed and what to verify in production.
2. Breaking/risky changes are announced before merge; rollback path is stated
   in the PR description.