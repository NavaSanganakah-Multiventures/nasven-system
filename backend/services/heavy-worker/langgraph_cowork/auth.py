"""Shared-secret auth for the Cowork LangGraph service.

core-api sends `x-cowork-secret: $COWORK_LANGGRAPH_SECRET` on every call.

Fail-closed rule (security.py): in a production deployment the service
REFUSES TO START without the secret (require_secret_in_production runs at
import). With the secret set, every request must present the exact match
(byte-wise, timing-safe; non-ASCII junk headers compare to no-match, not
500). Only explicit dev deployments may run open, for local convenience.

Registered in langgraph.json as: "auth": {"path": "./auth.py:auth"}
"""

import hmac
import os

from langgraph_sdk import Auth

from security import require_secret_in_production

auth = Auth()

# Fails closed: production boots only with a real secret.
require_secret_in_production()


def _header(headers: dict, name: str) -> str:
    if not headers:
        return ""
    for key, value in headers.items():
        k = key.decode("utf-8", "replace") if isinstance(key, bytes) else str(key)
        if k.lower() == name:
            return (
                value.decode("utf-8", "replace")
                if isinstance(value, bytes)
                else str(value)
            )
    return ""


def verify_cowork_secret(headers: dict) -> bool:
    secret = os.environ.get("COWORK_LANGGRAPH_SECRET", "").strip()
    if not secret:
        return False
    provided = _header(headers, "x-cowork-secret")
    # encode() makes the comparison byte-wise: compare_digest on str raises
    # TypeError for non-ASCII input, which would 500 an unauthenticated
    # caller instead of answering 401.
    return hmac.compare_digest(
        provided.encode("utf-8", "ignore"), secret.encode("utf-8")
    )


@auth.authenticate
async def authenticate(headers: dict) -> dict:
    if not verify_cowork_secret(headers):
        raise auth.exceptions.HTTPException(status_code=401, detail="unauthorized")
    return {
        "identity": "core-api",
        "permissions": ["runs:create", "runs:read", "threads:create", "threads:read", "threads:delete"],
    }
