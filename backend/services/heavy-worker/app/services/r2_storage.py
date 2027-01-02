"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Cloudflare R2 upload helper for the Python heavy worker.

The worker still renders to the local vault first (WeasyPrint needs a real
file). When STORAGE_DRIVER=r2 and the credentials are present, the finished
file is uploaded with the same `<zone>/<orgId>/<name>` style key the Node
adapter uses, so `media_files.storage_key` stays portable. `public/` keys go
to R2_PUBLIC_BUCKET, every other key to the private R2_BUCKET.

If R2 is not configured — or the upload fails — the local file is kept and the
caller reports `vps_local_disk`, which preserves the current VPS behaviour.
"""

import logging
from pathlib import Path
from typing import Optional

from ..config import (
    R2_ACCESS_KEY_ID,
    R2_ACCOUNT_ID,
    R2_BUCKET,
    R2_ENDPOINT,
    R2_PUBLIC_BASE_URL,
    R2_PUBLIC_BUCKET,
    R2_SINGLE_BUCKET_TRANSITIONAL,
    R2_SECRET_ACCESS_KEY,
    STORAGE_DRIVER,
)

logger = logging.getLogger("heavy-worker.r2")

_client = None


def r2_enabled() -> bool:
    return (
        STORAGE_DRIVER == "r2"
        and bool(R2_ACCOUNT_ID or R2_ENDPOINT)
        and bool(R2_ACCESS_KEY_ID)
        and bool(R2_SECRET_ACCESS_KEY)
        and bool(R2_BUCKET)
    )


def bucket_for_key(storage_key: str) -> str:
    """`public/` keys -> the public bucket, everything else -> the private one.

    Raises ValueError (fail closed) for a public key when no public bucket is
    configured; a private report is never written to the public bucket.
    """
    if not storage_key.startswith("public/"):
        return R2_BUCKET
    if R2_PUBLIC_BUCKET:
        if R2_PUBLIC_BUCKET == R2_BUCKET:
            raise ValueError("R2_PUBLIC_BUCKET must differ from R2_BUCKET")
        return R2_PUBLIC_BUCKET
    if R2_SINGLE_BUCKET_TRANSITIONAL:
        return R2_BUCKET
    raise ValueError("R2_PUBLIC_BUCKET is not configured; public uploads are refused")


def _get_client():
    global _client
    if _client is None:
        import boto3  # imported lazily so a local-only worker needs no AWS SDK

        _client = boto3.client(
            "s3",
            endpoint_url=R2_ENDPOINT or None,
            aws_access_key_id=R2_ACCESS_KEY_ID,
            aws_secret_access_key=R2_SECRET_ACCESS_KEY,
            region_name="auto",
        )
    return _client


def _exists(client, storage_key: str, bucket: str) -> bool:
    from botocore.exceptions import ClientError

    try:
        client.head_object(Bucket=bucket, Key=storage_key)
        return True
    except ClientError as exc:
        if str(exc.response.get("Error", {}).get("Code")) in ("404", "NoSuchKey", "NotFound"):
            return False
        raise


def upload_file(
    local_path: Path,
    storage_key: str,
    content_type: str = "application/pdf",
) -> bool:
    """Upload a NEW object and return True on success. Never raises.

    A committed object is immutable: when the key already exists nothing is written
    and False is returned. Keys are unique per job attempt (see pdf_tasks), so an
    existing key means a conflict, never a legitimate overwrite.
    """
    if not r2_enabled():
        return False
    try:
        bucket = bucket_for_key(storage_key)
        client = _get_client()
        if _exists(client, storage_key, bucket):
            logger.error("[R2] refusing to overwrite existing object %s", storage_key)
            return False
        client.upload_file(
            str(local_path),
            bucket,
            storage_key,
            ExtraArgs={"ContentType": content_type},
        )
        logger.info("[R2] uploaded %s -> r2://%s/%s", local_path, bucket, storage_key)
        return True
    except Exception as exc:  # noqa: BLE001 - fall back to the local vault
        logger.error("[R2] upload failed for %s: %s", storage_key, exc)
        return False


def public_url(storage_key: str) -> Optional[str]:
    """Public link only for an object that really sits in a distinct public bucket."""
    if not R2_PUBLIC_BASE_URL or not storage_key.startswith("public/"):
        return None
    if not R2_PUBLIC_BUCKET or R2_PUBLIC_BUCKET == R2_BUCKET:
        return None
    return f"{R2_PUBLIC_BASE_URL}/{storage_key}"
