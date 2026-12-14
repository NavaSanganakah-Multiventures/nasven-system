# Client Website Scraper (Crawl4AI) — Internal Service

General-purpose web scraper for **client work**: scrape any client/reference
website into markdown + links + media + screenshots, entirely online.
This is an internal team tool — **never expose it publicly**.

- Engine: [Crawl4AI](https://github.com/unclecode/crawl4ai) (open source,
  Docker image `unclecode/crawl4ai`), secure-by-default since 0.9.0 —
  an API token is mandatory, otherwise it binds container-loopback only.
- Called only from the core API (`modules/client-work`), never directly
  by browsers/clients. Results surface in the client portal
  (client.nasven.com) as scan reports.
- Link audits of our own sites run separately in GitHub Actions
  (`.github/workflows/link-check.yml`, lychee).

## Deploy (VPS)

```bash
cd infrastructure/scraper
cp .env.example .env
# generate + paste a token:
openssl rand -hex 32
docker compose up -d
curl http://127.0.0.1:11235/health   # -> {"status":"ok"} (no auth)
```

For a full client-site crawl, set `CRAWL4AI_ALLOW_DEEP_CRAWL=true` in `.env`
and recreate the container. Turn it back off afterwards.

## Access (team only)

The port is bound to `127.0.0.1` on the VPS. From your machine:

```bash
ssh -L 11235:127.0.0.1:11235 <vps>
# then open http://localhost:11235/playground and paste the API token
# into the token bar (top navigation) -> Set
```

## Quick use (Playground or curl)

```bash
# Scrape one page -> markdown + links + media
curl -X POST http://localhost:11235/crawl \
  -H "Authorization: Bearer $CRAWL4AI_API_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"urls": ["https://client-site.example"]}'
```

## Sizing (shared VPS)

Official docs require **>= 4GB RAM available** for the container. On the
shared production VPS (6GB total; API+PostgreSQL+Caddy resident) this stack
is capped at **3G RAM / 1.5 CPU** so crawls can never starve production.
On a dedicated scraper VPS, raise `mem_limit` to `4g` in the compose file.
Full plan: `plan/client-web-scraper-plan.md` and
`plan/platform-client-admin-architecture.md`.
