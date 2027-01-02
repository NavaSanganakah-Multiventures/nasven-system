"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Worker -> Core API: job claim and completion callback.

Every request body is signed: X-Callback-Signature = HMAC-SHA256(key, jobId \\n
claimToken \\n sha256(body)). In iam mode the request also carries a Google ID token
for this service's runtime account (audience = Core URL). Tokens, signatures and
bodies are never logged.
"""

import asyncio
import hashlib
import hmac
import json
import logging
from typing import Any, Dict, Optional

import httpx

from .. import config
from ..logsafe import clean

logger = logging.getLogger("heavy-worker.callback")
TIMEOUT_SECONDS = 10.0


class ClaimUnavailable(Exception):
    """Core could not be asked (network, auth, 5xx). Transient: the queue retries."""


def sign_request(job_id: str, claim_token: str, raw_body: bytes) -> str:
    key = (config.CALLBACK_SECRET or config.INTERNAL_WORKER_SECRET).encode("utf-8")
    body_hash = hashlib.sha256(raw_body).hexdigest()
    message = f"{job_id}\n{claim_token}\n{body_hash}".encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def _fetch_id_token(audience: str) -> str:
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    return id_token.fetch_id_token(google_requests.Request(), audience)


# Replaced in tests.
fetch_id_token = _fetch_id_token


async def _post(path: str, job_id: str, claim_token: str, payload: Dict[str, Any]) -> httpx.Response:
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "X-Callback-Signature": sign_request(job_id, claim_token, raw),
    }
    if config.WORKER_CALLBACK_AUTH == "iam":
        token = await asyncio.to_thread(fetch_id_token, config.CALLBACK_AUDIENCE)
        headers["Authorization"] = f"Bearer {token}"
    url = f"{config.CORE_API_URL.rstrip('/')}/api/v1/jobs/internal/{path}"
    async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
        return await client.post(url, content=raw, headers=headers)


async def claim_job(job_id: str) -> Dict[str, Any]:
    """Ask Core for the right to run the job.

    Returns {"state": "CLAIMED", "claimToken", "attempt"} or {"state": X} with X one of
    COMPLETED, FAILED, NOT_FOUND (skip the job) or LEASE_HELD (another attempt is
    running). Raises ClaimUnavailable for anything else.
    """
    try:
        resp = await _post("claim", job_id, "", {"jobId": job_id})
    except Exception as exc:
        raise ClaimUnavailable(f"claim request failed: {type(exc).__name__}") from exc
    if resp.status_code in (200, 409):
        try:
            data = resp.json()
        except ValueError as exc:
            raise ClaimUnavailable("claim response is not JSON") from exc
        state = data.get("state")
        if state == "CLAIMED" and data.get("claimToken") and isinstance(data.get("attempt"), int):
            return {"state": state, "claimToken": data["claimToken"], "attempt": data["attempt"]}
        if state in ("COMPLETED", "FAILED", "NOT_FOUND", "LEASE_HELD"):
            return {"state": state}
    raise ClaimUnavailable(f"claim answered HTTP {resp.status_code}")


async def release_claim(job_id: str, claim_token: str, attempt: int) -> bool:
    """Best effort: give the claim back after a transient failure so the queue's retry
    can claim at once. False when Core could not be reached; the lease then expires by itself."""
    try:
        resp = await _post("release", job_id, claim_token, {"jobId": job_id, "claimToken": claim_token, "attempt": attempt})
    except Exception as exc:
        logger.warning("[JOB %s] Could not release the claim: %s", clean(job_id), type(exc).__name__)
        return False
    return resp.status_code == 200


async def notify_core_api(
    job_id: str,
    status: str,
    result: Optional[Dict[str, Any]] = None,
    output_file_id: Optional[str] = None,
    error_message: Optional[str] = None,
    claim_token: str = "",
    attempt: int = 0,
) -> bool:
    """POST /api/v1/jobs/internal/callback. True when Core is done with this attempt.

    409 (stale claim, job already final, checksum mismatch) is final for this worker:
    retrying cannot change it, so it counts as handled.
    """
    payload = {
        "jobId": job_id,
        "status": status,
        "result": result or {},
        "outputFileId": output_file_id,
        "errorMessage": error_message,
        "claimToken": claim_token,
        "attempt": attempt,
    }
    try:
        resp = await _post("callback", job_id, claim_token, payload)
    except Exception as exc:
        logger.error("[JOB %s] Failed to dispatch callback to Core API: %s", clean(job_id), type(exc).__name__)
        return False
    if resp.status_code == 200:
        logger.info("[JOB %s] Successfully notified Core API: status=%s", clean(job_id), clean(status))
        return True
    if resp.status_code == 409:
        logger.warning("[JOB %s] Core rejected the callback as stale or final (409); not retrying", clean(job_id))
        return True
    logger.error("[JOB %s] Core API returned HTTP %s", clean(job_id), resp.status_code)
    return False
