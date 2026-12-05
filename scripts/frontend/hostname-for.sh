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
    navasanganakah-site) echo "navasanganakah.com" ;;
    yagya-ashram)        echo "yagyaashram.com" ;;
    account)             echo "account.nasven.com" ;;
    acharypdt-site)      echo "www.acharypdt.com" ;;
    *)                   echo "$1.nasven.com" ;;
  esac
}
