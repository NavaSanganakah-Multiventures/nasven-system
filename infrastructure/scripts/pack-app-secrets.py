#!/usr/bin/env python3
# ==============================================================================
# NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
# Pack GitHub-provided application secrets into one base64 JSON payload.
#
# Reads the same secret names as WORKER_RUNTIME_SECRET_KEYS in
# backend/scripts/ci/prepare-worker-deploy.ts — the VPS Docker stack reads the
# identical env vars, so one list serves both runtimes. OIDC_PRIVATE_KEY and
# METRICS_TOKEN further below are VPS-only additions (retired Worker path).
#
# CI (deploy-vps.yml, vps-secrets-sync.yml) passes the GitHub secrets as env
# vars, then ships this script's stdout to the VPS as NASVEN_APP_SECRETS_B64.
#
# - Secrets not set in GitHub are SKIPPED so the VPS keeps its existing value.
# - Only key NAMES are ever logged; values are never echoed.
# - stdout: the base64 payload. stderr: GitHub Actions annotations.
# ==============================================================================

import base64
import json
import os
import sys
import re

KEYS = [
    "MIGRATION_ADMIN_SECRET",
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
    "INTERNAL_WORKER_SECRET",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
    "PORTAL_ENCRYPTION_KEY",
    "SMTP_USER",
    "SMTP_PASS",
    # Non-secret SMTP transport config (ZeptoMail India by default) — the VPS
    # .env needs these too; the Worker gets them from wrangler vars.
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_IS_PUBLIC_SUBMISSION",
    "SMTP_FROM_EMAIL",
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    # Astrology has its own Razorpay account (separate keys + webhook secret).
    "ASTROLOGY_RAZORPAY_KEY_ID",
    "ASTROLOGY_RAZORPAY_KEY_SECRET",
    "ASTROLOGY_RAZORPAY_WEBHOOK_SECRET",
    "ZOHO_PAYMENTS_ACCOUNT_ID",
    "ZOHO_PAYMENTS_API_KEY",
    "ZOHO_PAYMENTS_SIGNING_KEY",
    "ZOHO_PAYMENTS_WEBHOOK_SECRET",
    "ZOHO_PAYMENTS_CLIENT_ID",
    "ZOHO_PAYMENTS_CLIENT_SECRET",
    "ZOHO_PAYMENTS_REFRESH_TOKEN",
    # Superadmin hardening: IP perimeter + emergency rescue key
    "ADMIN_ALLOWED_IPS",
    "ADMIN_EMERGENCY_KEY",
    # OIDC signing key (RS256; audit 2026-12-13 found production running the
    # HS256 fallback because this was never packed) + /metrics scrape token.
    "OIDC_PRIVATE_KEY",
    "METRICS_TOKEN",
    # LiveKit WebRTC signaling URL (media never touches the backend)
    "LIVEKIT_URL",
    # Cloudflare Workers AI adapter (modules/ai/adapters/cloudflare.adapter):
    # same token deploy-vps already uses to fetch the tunnel token. Without
    # these two on the VPS the adapter reports unavailable and every AI
    # feature (incl. VartaLekh article generation) returns honest 501.
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    # Gemini fallback adapter (chain position 2). Skipped while the secret is
    # unset; the day GEMINI_API_KEY is added in GitHub it packs automatically.
    "GEMINI_API_KEY",
    # Cowork LangGraph module (Rule 24): core-api on this (AWS) VPS reaches
    # the LangGraph service on the Oracle VPS. COWORK_LANGGRAPH_URL is
    # derived from ORACLE_HOST in the workflows (http://<ORACLE_HOST>:2024);
    # both are skipped while unset, deploy-cowork.yml links them directly.
    "COWORK_LANGGRAPH_URL",
    "COWORK_LANGGRAPH_SECRET",
    # Cowork: dedicated AI-key encryption secret (env.ts falls back to
    # JWT_ACCESS_SECRET while this is unset, so AI provider save never 500s).
    "AI_KEY_ENCRYPTION_SECRET",
    # Cowork OAuth connectors (core-api on the AWS VPS runs every OAuth
    # flow; Oracle LangGraph never reads these). GitHub Actions reserves
    # the GITHUB_ secret prefix, hence COWORK_GITHUB_* names (Rule 24).
    "ZOHO_BOOKS_CLIENT_ID",
    "ZOHO_BOOKS_CLIENT_SECRET",
    "COWORK_ZOHO_REDIRECT_URI",
    "COWORK_FRONTEND_URL",
    "GOOGLE_OAUTH_CLIENT_ID",
    "GOOGLE_OAUTH_CLIENT_SECRET",
    "COWORK_GOOGLE_REDIRECT_URI",
    "COWORK_GMAIL_REDIRECT_URI",
    "COWORK_GOOGLE_DRIVE_REDIRECT_URI",
    "SLACK_CLIENT_ID",
    "SLACK_CLIENT_SECRET",
    "COWORK_SLACK_REDIRECT_URI",
    "NOTION_CLIENT_ID",
    "NOTION_CLIENT_SECRET",
    "COWORK_NOTION_REDIRECT_URI",
    "COWORK_GITHUB_CLIENT_ID",
    "COWORK_GITHUB_CLIENT_SECRET",
    "COWORK_GITHUB_REDIRECT_URI",
    # Zoho Mail / Zoho Projects OAuth apps (separate Zoho consoles; the
    # GITHUB_ prefix reservation does not apply, names stay ZOHO_*).
    "ZOHO_MAIL_CLIENT_ID",
    "ZOHO_MAIL_CLIENT_SECRET",
    "COWORK_ZOHO_MAIL_REDIRECT_URI",
    "ZOHO_PROJECTS_CLIENT_ID",
    "ZOHO_PROJECTS_CLIENT_SECRET",
    "COWORK_ZOHO_PROJECTS_REDIRECT_URI",
    # Self-hosted Vishtuti model server on the Oracle VPS (port 4090). The
    # core-api VPS reaches it at http://<ORACLE_HOST>:4090/v1; the token is
    # optional (server may run keyless behind the restricted port).
    "VISHTUTI_BASE_URL",
    "VISHTUTI_TOKEN",
    # Firebase Cloud Messaging HTTP v1 service account (optional; in-app
    # notifications still work without it). Minified onto one line below.
    "FIREBASE_SERVICE_ACCOUNT_JSON",
]


def main() -> int:
    payload = {k: os.environ[k].strip() for k in KEYS if os.environ.get(k, "").strip()}
    # Public production widget. A missing credential preserves the VPS settings.
    secret = os.environ.get("TURNSTILE_SECRET_KEY", "").strip()
    if secret:
        site = "0x4AAAAAAHLPA7PoMtIfak3-"
        host = "account.nasven.com"
        if (not re.fullmatch(r"[A-Za-z0-9_-]{20,128}", secret) or secret == site
                or (os.getenv("TURNSTILE_SITE_KEY", "").strip() or site) != site
                or (os.getenv("TURNSTILE_HOSTNAMES", "").strip() or host) != host):
            print("::error::Invalid production Turnstile configuration", file=sys.stderr)
            return 1
        payload.update(TURNSTILE_SECRET_KEY=secret, TURNSTILE_SITE_KEY=site,
                       TURNSTILE_HOSTNAMES=host)
    # Multiline values (PEM keys) must arrive in .env as ONE line with literal
    # \n escapes — env.ts unescapes them (OIDC_PRIVATE_KEY). A raw multiline
    # value corrupts .env parsing on the VPS (audit 2026-12-13 incident).
    if "OIDC_PRIVATE_KEY" in payload:
        payload["OIDC_PRIVATE_KEY"] = payload["OIDC_PRIVATE_KEY"].replace("\n", "\\n")
    # Compact multiline service-account JSON onto a single .env line.
    if "FIREBASE_SERVICE_ACCOUNT_JSON" in payload:
        try:
            payload["FIREBASE_SERVICE_ACCOUNT_JSON"] = json.dumps(
                json.loads(payload["FIREBASE_SERVICE_ACCOUNT_JSON"]),
                separators=(",", ":"),
            )
        except json.JSONDecodeError:
            print(
                "::error::FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.",
                file=sys.stderr,
            )
            return 1
    missing = [k for k in KEYS if not os.environ.get(k, "").strip()]

    if not payload:
        print(
            "::error::No application secrets are set in GitHub; nothing to sync. "
            "Add them under Settings > Secrets and variables > Actions.",
            file=sys.stderr,
        )
        return 1

    sys.stdout.write(base64.b64encode(json.dumps(payload).encode()).decode())

    if missing:
        print(
            f"::warning::{len(missing)} application secret(s) not set in GitHub; "
            f"the VPS keeps its existing values for: {', '.join(missing)}",
            file=sys.stderr,
        )
    print(
        f"::notice::Packed {len(payload)} secret(s) for the VPS .env: "
        f"{', '.join(sorted(payload))}",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
