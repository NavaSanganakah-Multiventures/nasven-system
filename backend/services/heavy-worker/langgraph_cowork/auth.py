"""Shared-secret auth for the Cowork LangGraph service.

core-api sends `x-cowork-secret: $COWORK_LANGGRAPH_SECRET` on every call.
When the env var is unset the check passes (local dev convenience) — in
production it MUST be set on both sides, and the service should still be
reachable only from core-api (loopback/private network), never public.

Registered in langgraph.json as: "auth": {"path": "./auth.py:auth"}
"""

import hmac
import os

from langgraph_sdk import Auth

auth = Auth()


def _header(headers: dict, name: str) -> str:
    if not headers:
        return ""
    for key, value in headers.items():
        k = key.decode() if isinstance(key, bytes) else str(key)
        if k.lower() == name:
            return value.decode() if isinstance(value, bytes) else str(value)
    return ""


def verify_cowork_secret(headers: dict) -> bool:
    secret = os.environ.get("COWORK_LANGGRAPH_SECRET", "").strip()
    if not secret:
        # Fail closed when the deployment declares production, open only in dev.
        env_name = (
            os.environ.get("COWORK_LANGGRAPH_ENV", "") or os.environ.get("NODE_ENV", "")
        ).strip().lower()
        return env_name != "production"
    provided = _header(headers, "x-cowork-secret")
    return hmac.compare_digest(provided, secret)


@auth.authenticate
async def authenticate(headers: dict) -> dict:
    if not verify_cowork_secret(headers):
        raise auth.exceptions.HTTPException(status_code=401, detail="unauthorized")
    return {
        "identity": "core-api",
        "permissions": ["runs:create", "runs:read", "threads:create", "threads:read", "threads:delete"],
    }
