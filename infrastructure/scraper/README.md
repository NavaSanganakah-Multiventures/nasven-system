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

## Security: egress must stay restricted

The core API validates the submitted URL (`normalizePublicHttpUrl` in
`client-work.http.ts`: no private/loopback/link-local/metadata literals), but
Crawl4AI resolves DNS and follows redirects itself. A public hostname that
resolves (or redirects) to a private address is therefore only stopped at the
network layer. On the VPS:

- Keep this container on its own Docker network and block its egress to
  private, loopback, link-local and metadata ranges (169.254.0.0/16,
  10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 100.64.0.0/10, fd00::/8,
  fe80::/10) with the host firewall; allow only public internet.
- Never run it on a network where the core API, PostgreSQL or the Docker
  socket is reachable from it.
- The API token is mandatory (server is secure-by-default since 0.9.0:
  without it the server binds container-loopback and is unreachable).
- Link audits of our own sites run separately in GitHub Actions
  (`.github/workflows/link-check.yml`, lychee).

## SSRF / egress boundary

The core API validates the submitted URL's literal host (`normalizePublicHttpUrl`
in `client-work.http.ts`: loopback/private/link-local/reserved IPs, `*.localhost`,
internal suffixes, embedded credentials) and the scrape never runs without an
admin/superadmin. Crawl4AI itself still resolves DNS and follows redirects, so a
public hostname can resolve to an internal address (DNS rebinding) or redirect to
`169.254.169.254`. That is enforced at the fetch layer, not in the API:

- Keep this service on a network whose outbound traffic to private ranges is
  rejected (see the `DOCKER-USER` note in `docker-compose.yml`).
- The port stays bound to `127.0.0.1`; never publish it.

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

## Egress firewall (enforce before first crawl)

The API validates scrape targets (literal + DNS-resolved addresses), but the
scraper's Chromium re-resolves DNS and follows redirects itself — a rebinding
domain or a public URL redirecting to a private address would otherwise reach
the fetcher unchecked. Apply the host firewall from this repo after starting
the container:

```bash
sudo bash egress-firewall.sh --dry-run   # review, then:
sudo bash egress-firewall.sh             # blocks scraper -> private/metadata ranges
```

It inserts DOCKER-USER rules for the container IP only (public egress stays
allowed). Remove anytime with `--remove`. Verify with the commands printed by
the script (metadata IP blocked, example.com still 200).

**Persistence:** iptables rules are memory-only. Re-run the script after a
reboot or container recreate (the container IP can change), or install it as a
systemd oneshot that runs after docker.service, e.g.
`/etc/systemd/system/nasven-scraper-egress.service`:

```ini
[Unit]
After=docker.service
Requires=docker.service

[Service]
Type=oneshot
# Wait for the compose-managed container before applying rules.
ExecStart=/bin/sh -c 'for i in $$(seq 1 30); do docker inspect nasven-crawl4ai >/dev/null 2>&1 && exec /usr/local/sbin/egress-firewall.sh; sleep 2; done; echo "crawl4ai container not found after 60s" >&2; exit 1'
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
```

Then `systemctl enable --now nasven-scraper-egress` (copy the script to
`/usr/local/sbin/` first). Re-running is idempotent.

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
