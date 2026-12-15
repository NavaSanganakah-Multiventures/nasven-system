# Frontend apps on Cloudflare Workers

Date: 07-12-2026 · Status: **IMPLEMENTED** — every frontend app is live on Cloudflare Workers (Rule 05 §4 topology law; enforced by `backend/scripts/ci/check-frontend-topology.ts`)

## The rule this follows

| Rule | What it says | How this obeys it |
|---|---|---|
| **03 §1** | everything in the monorepo, `frontend/apps/<name>` | the build runs **in place**; nothing is copied out |
| **05 §2** | `npm install --legacy-peer-deps`, `npm --prefix frontend/apps/<app> run build` | the script uses npm, never pnpm |
| **05 §2.1** | `wrangler deploy`, and `--dry-run` must pass first | the dry-run is step 4, the deploy is step 5 |
| **18** | dual runtime, portability gate | the same app builds for the VPS and for the Worker; the dry-run is the gate |

## One command, one app or all of them

```bash
./scripts/frontend/deploy-worker.sh astrology      # one app
./scripts/frontend/deploy-worker.sh all --dry-run  # build everything, deploy nothing
./scripts/frontend/deploy-worker.sh all            # build and deploy everything
```

Per app the script does:

```
npm install --legacy-peer-deps
opennextjs-cloudflare build
wrangler deploy --dry-run          ← Rule 18 gate
wrangler deploy
```

A failing app does not stop the others; the failures are listed at the end and
the exit code is non-zero. Nothing is hidden behind `|| true`.

## Why a template and not ten config files

`infrastructure/cloudflare/frontend-worker.template.jsonc` is rendered into
`frontend/apps/<app>/wrangler.jsonc` by the script. Ten committed copies of the
same settings would drift apart within a month, and the drift would only show up
as a deploy that behaves differently on one app.

## Why npm and not pnpm

pnpm was removed in PR-29, for two concrete reasons:

- `frontend/pnpm-lock.yaml` was broken (`ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`),
  so a clean pnpm install could not work at all.
- pnpm creates **symlinked** `node_modules`. OpenNext copies Next.js into its
  build directory and cannot follow those symlinks, so every app failed with
  ~54 `Could not resolve next/dist/server/*` errors. The same app built without
  a single error once `node_modules` came from npm.

## What each app becomes

| App | Worker | Status |
|---|---|---|
| nasven-site | `nasven-web-nasven-site` | **LIVE** (OpenNext Worker) |
| navasanganakah-site | `nasven-web-navasanganakah-site` | **LIVE** (OpenNext Worker, apex + www) |
| account, astrology, admin, yagya-ashram, client-portal | `nasven-web-<app>` | **LIVE** (OpenNext Workers; client-portal = client.nasven.com) |
| acharypdt-site | `nasven-web-acharypdt-site` | **LIVE** (static-assets Worker) |

## Two things the sandbox cannot do

1. **A Next build takes 4–5 minutes**, and the sandbox caps a command at 300 s.
   The OpenNext build gets through Next and then runs out of time during the
   packaging step. On a machine or in CI it completes in one go.
2. **wrangler cannot reach api.cloudflare.com from the sandbox** (not on the
   egress allowlist), so the deploy step needs to run where the network allows
   it.

Neither is a code problem, and neither affects the VPS.

## Every app gets a custom domain, not a route

The template carries it, so every app deployed through the script gets one:

```jsonc
"routes": [
  { "pattern": "astrology.nasven.com", "custom_domain": true }
]
```

The script fills `__ROUTES__` from a small table (an app may answer on more than
one host — every host in the table becomes a custom domain in the `routes`
array):

| App | Hostname(s) |
|---|---|
| `nasven-site` | `www.nasven.com` |
| `navasanganakah-site` | `www.navasanganakah.com` + `navasanganakah.com` |
| `yagya-ashram` | `yagyaashram.com` + `www.yagyaashram.com` |
| `vartalekh` | `vartalekh.in` + `www.vartalekh.in` |
| `account` | `account.nasven.com` |
| `acharypdt-site` | `www.acharypdt.com` |
| `consult` | `consult.astro.nasven.com` |
| `client-portal` | `client.nasven.com` |
| everything else | `<app>.nasven.com` |

This table mirrors `scripts/frontend/hostname-for.sh`, which is the single source of truth both deploy paths source; update the script first and this table with it.

`yagya-ashram` needs both: the app's `metadataBase`, its OG url and its
`sitemap.ts` all point at `https://www.yagyaashram.com`, so www is the canonical
host. While only the apex was attached, `www.yagyaashram.com` had no DNS record
at all and browsers answered `DNS_PROBE_FINISHED_NXDOMAIN`.

`wrangler deploy` then creates the domain, the DNS record and the certificate in
one step — nothing to click.

### Why not routes

On 24-11-2026 the `nasven.com/*` and `www.nasven.com/*` routes **disappeared from
the zone on their own**. No error, no warning, no log entry — `nasven.com` just
stopped answering. A custom domain cannot fail that way: it belongs to the
Worker, not to a pattern the zone must keep.
