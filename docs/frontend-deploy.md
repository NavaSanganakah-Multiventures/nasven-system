# Frontends on Cloudflare

Date: 22-11-2026 · Status: **PLANNED** (workflow committed, never run)

## What the eleven apps actually are

| App | Build output | Can it be a static export? |
|---|---|---|
| `nasven-site` | `output: "export"` | ✅ already static |
| the other ten | `output: 'standalone'` | ❌ no — see below |

Static export was the first thing worth checking, because it is far cheaper: no
Node runtime, no adapter, free on Workers. It does not fit:

- **3 API route handlers** live inside frontend apps. `output: 'export'` cannot
  ship them.
- **`navasanganakah-site` uses `headers()`** in `next.config` and has a `[lang]`
  dynamic segment. Export ignores `headers()` and needs `generateStaticParams`.
- **2 dynamic segments** would each need a static-parameter list.

Converting ten apps to static export is not a build flag, it is a rewrite of
those three things per app, with a working site as the hostage. So the pipeline
uses **OpenNext** (`@opennextjs/cloudflare`), which packages the existing
standalone build as a Worker without touching app code.

## What the workflow does

`.github/workflows/deploy-frontend.yml`, manual dispatch:

```
app = navasanganakah-site | crm | … | all
dry_run = true (default)  →  build only, deploy nothing
```

For each app: install deps → install OpenNext + wrangler **with `--no-save`** →
copy the shared config in → `opennextjs-cloudflare build` → `wrangler deploy`.

`--no-save` is deliberate: the app's `package.json` and lockfile stay exactly as
they are, so a failed pilot leaves the repo unchanged.

## Why the config is a template

`frontend/cloudflare/wrangler.template.jsonc` is one file; the workflow replaces
`__APP__` and writes a per-app `wrangler.jsonc` at build time. Eleven
near-identical configs committed to the repo would drift apart within a month.

Each app becomes its own Worker, named `nasven-web-<app>`. Separate Workers mean
separate deploys, separate caches, and one broken app cannot take the others
down.

## What this does NOT change

- **No app code is touched.** Same `next.config`, same pages, same API calls.
- **No DNS is changed.** The sites keep serving from the VPS until a route is
  added on purpose.
- **The frontend is already behind Cloudflare.** `*.nasven.com` is proxied
  (`3.6.15.179`, proxied=true), so WAF, DDoS protection and TLS are already in
  front of every site today. Moving to Workers buys **speed and cost**, not
  security that is currently missing. Worth saying plainly.

## Order of work

1. `nasvanganakah-site` — the corporate site, most visible, fewest pages.
2. `nasven-site` — already static; it could skip OpenNext entirely and deploy as
   plain static assets.
3. The nine panel apps, one run each, watching for anything that needs a Node
   API the Worker does not have.

Do not sweep `all` until at least two apps have deployed cleanly one at a time.
