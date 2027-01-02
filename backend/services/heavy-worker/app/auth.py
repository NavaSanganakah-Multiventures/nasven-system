"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Request authentication for the worker's internal endpoints.

Authentication is a FastAPI dependency so it runs before request-body
validation: an unauthenticated caller never gets its input echoed back in a 422.

/internal/jobs/dispatch always needs X-Internal-Secret (VPS path).
/internal/jobs/run depends on WORKER_RUN_AUTH:
  secret  X-Internal-Secret only.
  iam     A Google-signed ID token (Authorization: Bearer) whose audience is this
          service URL and whose verified email is the Core runtime service
          account that creates the Cloud Tasks. Cloud Run IAM is a second gate at
          the edge, but any other run.invoker identity (a deployer, a future
          service) fails here. The Cloud Tasks headers are not checked: their
          expected values are public, so they prove nothing.
"""

import hmac
import logging
from typing import Optional

from fastapi import Header, HTTPException, status

from . import config

logger = logging.getLogger("heavy-worker.auth")

GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")
CERT_FETCH_TIMEOUT_SECONDS = 5


class VerifierUnavailable(Exception):
    """Google's signing certificates could not be fetched: a transient condition."""


def secrets_equal(supplied: Optional[str], expected: str) -> bool:
    """Constant-time comparison that never raises on non-ASCII header values."""
    if not supplied or not expected:
        return False
    return hmac.compare_digest(supplied.encode("utf-8"), expected.encode("utf-8"))


def _verify_google_id_token(token: str, audience: str) -> dict:
    from google.auth import exceptions as auth_exceptions
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    class _BoundedRequest(google_requests.Request):
        def __call__(self, url, method="GET", body=None, headers=None,
                     timeout=CERT_FETCH_TIMEOUT_SECONDS, **kwargs):
            return super().__call__(url, method, body, headers, timeout, **kwargs)

    try:
        return id_token.verify_oauth2_token(token, _BoundedRequest(), audience=audience)
    except auth_exceptions.TransportError as exc:
        raise VerifierUnavailable(str(exc)) from exc


# Replaced in tests; the real verifier is imported lazily so the VPS path
# (WORKER_RUN_AUTH=secret) does not need google-auth at all.
verify_google_id_token = _verify_google_id_token


def oidc_authorized(authorization: Optional[str]) -> bool:
    """True only for a valid Google ID token from the configured invoker account."""
    audience, expected_email = config.WORKER_OIDC_AUDIENCE, config.WORKER_EXPECTED_INVOKER_SA
    if not audience or not expected_email:
        logger.error("WORKER_OIDC_AUDIENCE and WORKER_EXPECTED_INVOKER_SA must be set in iam mode")
        return False
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return False
    try:
        claims = verify_google_id_token(token.strip(), audience)
    except VerifierUnavailable:
        raise
    except Exception:
        logger.warning("ID token rejected")
        return False
    return (
        claims.get("iss") in GOOGLE_ISSUERS
        and claims.get("aud") == audience
        and claims.get("email_verified") is True
        and isinstance(claims.get("email"), str)
        and hmac.compare_digest(claims["email"].encode("utf-8"), expected_email.encode("utf-8"))
    )


def _forbidden() -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")


async def require_internal_secret(
    x_internal_secret: Optional[str] = Header(None, alias="X-Internal-Secret"),
) -> None:
    if not secrets_equal(x_internal_secret, config.INTERNAL_WORKER_SECRET):
        raise _forbidden()


async def require_run_auth(
    x_internal_secret: Optional[str] = Header(None, alias="X-Internal-Secret"),
    authorization: Optional[str] = Header(None),
) -> None:
    if config.WORKER_RUN_AUTH == "iam":
        try:
            allowed = oidc_authorized(authorization)
        except VerifierUnavailable:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Token verification unavailable"
            )
        if not allowed:
            raise _forbidden()
        return
    if not secrets_equal(x_internal_secret, config.INTERNAL_WORKER_SECRET):
        raise _forbidden()
