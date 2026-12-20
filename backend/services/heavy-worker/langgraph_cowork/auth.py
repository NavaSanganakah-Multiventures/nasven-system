"""Shared-secret auth for the Cowork LangGraph service.

core-api sends `x-cowork-secret: $COWORK_LANGGRAPH_SECRET` on every call.

Fail-closed rule (security.py): in a production deployment the service
REFUSES TO START without the secret (require_secret_in_production runs at
import). With the secret set, every request must present the exact match
(byte-wise, timing-safe; non-ASCII junk headers compare to no-match, not
500). Only explicit dev deployments may run open, for local convenience.

Per-request AI provider config arrives as transient `x-cowork-ai-*` headers
(provider, model, api key, project, location, region). Those extra keys are
returned on the authenticated user dict so the graph middleware can build a
provider model for that run only. `langgraph_auth_user` is request-scoped
and excluded from checkpoint persistence by langgraph_api — raw keys are
never stored.

Registered in langgraph.json as: "auth": {"path": "./auth.py:auth"}
"""

import hmac
import os

from langgraph_sdk import Auth

from security import require_secret_in_production

auth = Auth()

# Fails closed: production boots only with a real secret.
require_secret_in_production()

AI_PROVIDERS = ("sarvam", "vertex", "oracle", "groq", "opencode", "gemini", "local_ai")

_AI_FIELDS = (
    ("model", "x-cowork-ai-model", 160),
    ("api_key", "x-cowork-ai-key", 512),
    ("project", "x-cowork-ai-project", 160),
    ("location", "x-cowork-ai-location", 80),
    ("region", "x-cowork-ai-region", 80),
)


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


def ai_provider_config(headers: dict) -> dict[str, str]:
    """Parse transient provider headers; unknown providers are ignored."""
    provider = _header(headers, "x-cowork-ai-provider").strip().lower()
    if provider not in AI_PROVIDERS:
        return {}
    out = {"provider": provider}
    for field, header_name, limit in _AI_FIELDS:
        value = _header(headers, header_name).strip()[:limit]
        if value:
            out[field] = value
    return out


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
        **ai_provider_config(headers),
    }
