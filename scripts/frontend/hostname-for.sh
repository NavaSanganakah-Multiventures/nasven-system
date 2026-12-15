#!/usr/bin/env bash
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
#
# One source of truth for "which hostname does this frontend app answer on".
#
# Sourced by:
#   scripts/frontend/deploy-worker.sh          (manual / VPS deploy)
#   .github/workflows/deploy-frontend.yml      (CI deploy)
#
# It lives in its own file because the two deploy paths had already drifted
# apart: one wrangler template carried the custom-domain route, the other had
# lost it, so the same app behaved differently depending on who deployed it.

hostname_for() {
  case "$1" in
    nasven-site)         echo "www.nasven.com" ;;
    # Apex AND www: lib/site.ts calls www canonical (DEFAULT_SITE_URL), and
    # next.config redirects the apex there — both hosts are custom domains
    # on the same Worker (the yagya-ashram pattern).
    navasanganakah-site) echo "www.navasanganakah.com navasanganakah.com" ;;
    # Apex AND www, because the app itself calls www canonical: app/layout.tsx
    # metadataBase, the OG url and app/sitemap.ts all point at
    # https://www.yagyaashram.com. With only the apex attached, www had no DNS
    # record at all and browsers answered DNS_PROBE_FINISHED_NXDOMAIN.
    yagya-ashram)        echo "yagyaashram.com www.yagyaashram.com" ;;
    account)             echo "account.nasven.com" ;;
    acharypdt-site)      echo "www.acharypdt.com" ;;
    # Dedicated astrologer-consultation marketplace; the user picked the
    # astro subdomain so calculation (astrology.nasven.com) and consultation
    # (consult.astro.nasven.com) read as siblings under one umbrella.
    consult)             echo "consult.astro.nasven.com" ;;
    # Client portal (client-work platform) — short customer-facing host.
    client-portal)       echo "client.nasven.com" ;;
    # VartaLekh editorial platform — apex AND www on the same Worker.
    vartalekh)           echo "vartalekh.in www.vartalekh.in" ;;
    *)                   echo "$1.nasven.com" ;;
  esac
}

# The wrangler `routes` array for an app, as JSON. hostname_for() may return more
# than one host for an app that answers on both an apex and its www; rendering the
# array here keeps every deploy path (script and CI) attaching exactly the same
# custom domains.
routes_json_for() {
  local hosts h out=""
  hosts="$(hostname_for "$1")"
  for h in $hosts; do
    [ -n "$out" ] && out="$out,"
    out="$out{\"pattern\":\"$h\",\"custom_domain\":true}"
  done
  printf '[%s]' "$out"
}
