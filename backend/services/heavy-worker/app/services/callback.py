"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Worker Webhook Callback Service
Notifies Node.js Core API of task completion or failure.
"""

import logging
from typing import Any, Dict, Optional
import httpx
from ..config import CORE_API_URL, INTERNAL_WORKER_SECRET

logger = logging.getLogger("heavy-worker.callback")

async def notify_core_api(
    job_id: str,
    status: str,
    result: Optional[Dict[str, Any]] = None,
    output_file_id: Optional[str] = None,
    error_message: Optional[str] = None
) -> bool:
    """
    Sends POST /api/v1/jobs/internal/callback to Node.js Core API.
    """
    callback_url = f"{CORE_API_URL.rstrip('/')}/api/v1/jobs/internal/callback"
    payload = {
        "jobId": job_id,
        "status": status,
        "result": result or {},
        "outputFileId": output_file_id,
        "errorMessage": error_message,
    }
    headers = {
        "Content-Type": "application/json",
        "X-Internal-Secret": INTERNAL_WORKER_SECRET,
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(callback_url, json=payload, headers=headers)
            if resp.status_code == 200:
                logger.info(f"[JOB {job_id}] Successfully notified Core API: status={status}")
                return True
            else:
                logger.error(
                    f"[JOB {job_id}] Core API returned HTTP {resp.status_code}: {resp.text}"
                )
                return False
    except Exception as exc:
        logger.error(f"[JOB {job_id}] Failed to dispatch callback to Core API: {exc}")
        return False
