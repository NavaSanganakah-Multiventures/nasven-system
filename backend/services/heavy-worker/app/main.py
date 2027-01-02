"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Standalone Python 3.11+ FastAPI Heavy Compute Worker on Port 8000
CPU-Intensive Tasks: PDF Rendering, OCR Extraction, Bulk Data Imports, AI/Astrology
"""

import asyncio
import logging
from typing import Any, Dict, Optional
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .auth import require_internal_secret, require_run_auth
from .config import HOST, JOB_TIMEOUT_SECONDS, PORT
from .logsafe import clean
from .services.callback import ClaimUnavailable, claim_job, notify_core_api, release_claim
from .tasks.data_tasks import (
    process_bulk_import,
    process_ocr_extract,
)
from .tasks.pdf_tasks import UploadFailed, generate_invoice_pdf, generate_astrology_report_pdf

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("heavy-worker")

app = FastAPI(
    title="NASVEN Sovereign Heavy Worker Engine",
    description="Dedicated Background Compute Service for NAVASANGANAKAH MULTIVENTURES",
    version="1.0.0",
    # Internal-only service: never expose interactive API docs/enumeration
    # surfaces, even if the port is ever reachable beyond the Docker network
    # (audit 2026-12-13).
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


@app.exception_handler(RequestValidationError)
async def _validation_error(_request: Request, _exc: RequestValidationError):
    # Never echo the submitted body back (it can hold personal data).
    return JSONResponse(status_code=422, content={"detail": "Invalid request body"})

# Bounded concurrency (audit 2026-12-13): BackgroundTasks otherwise run on an
# unbounded thread pool — a burst of PDF jobs could saturate CPU/disk and
# starve every tenant. Excess jobs wait in the event loop queue instead.
_JOB_CONCURRENCY = asyncio.Semaphore(2)

class JobDispatchRequest(BaseModel):
    # Identifiers are logged: only plain id characters are accepted (log injection guard).
    jobId: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")
    orgId: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")
    jobType: str = Field(pattern=r"^[A-Za-z0-9_]{1,64}$")
    payload: Optional[Dict[str, Any]] = None

# Not idempotent: a crashed attempt is re-claimed after its lease and would run twice.
# Core refuses them in queue mode too; the run endpoint never executes them.
_QUEUE_UNSAFE = ("BULK_IMPORT", "OCR_EXTRACT")


async def _claim(job_id: str) -> Optional[Dict[str, Any]]:
    """Claim the job. None means skip it (already COMPLETED/FAILED or unknown).
    Raises ClaimUnavailable when another attempt holds the lease or Core cannot be asked."""
    claim = await claim_job(job_id)
    if claim["state"] == "CLAIMED":
        return claim
    if claim["state"] == "LEASE_HELD":
        raise ClaimUnavailable("another attempt holds the lease")
    logger.info("Job %s is %s; nothing to run", clean(job_id), clean(claim["state"]))
    return None


async def execute_heavy_job(job_id: str, org_id: str, job_type: str, payload: Dict[str, Any]):
    """Concurrency-bounded entry point used by the dispatch endpoint."""
    async with _JOB_CONCURRENCY:
        try:
            claim = await _claim(job_id)
        except ClaimUnavailable as exc:
            logger.error("Job %s not started: %s", clean(job_id), clean(exc))
            return
        if claim:
            await _execute_heavy_job_inner(job_id, org_id, job_type, payload, claim=claim)


async def _execute_heavy_job_inner(
    job_id: str, org_id: str, job_type: str, payload: Dict[str, Any], retry_transient: bool = False,
    claim: Optional[Dict[str, Any]] = None,
) -> bool:
    """
    Executes CPU-heavy operations and notifies Node.js Core API upon conclusion.
    Returns True when the Core API acknowledged the final status. With
    retry_transient (run endpoint only), an UploadFailed sends no callback and
    returns False so the queue retries; the dispatch path keeps FAILED.
    The claim (token and attempt from Core) is sent back with the callback; Core
    rejects a callback whose claim is no longer current.
    """
    logger.info("Starting async processing for job %s (type: %s)", clean(job_id), clean(job_type))
    fence = {"claim_token": (claim or {}).get("claimToken", ""), "attempt": (claim or {}).get("attempt", 0)}
    try:
        if retry_transient and job_type in _QUEUE_UNSAFE:
            raise ValueError(f"{job_type} is not idempotent and cannot run from the queue")
        if job_type in ("PDF_INVOICE", "PDF_REPORT"):
            result = await asyncio.to_thread(generate_invoice_pdf, job_id, payload, fence["attempt"])
        elif job_type == "BULK_IMPORT":
            result = await asyncio.to_thread(process_bulk_import, job_id, payload)
        elif job_type == "OCR_EXTRACT":
            result = await asyncio.to_thread(process_ocr_extract, job_id, payload)
        elif job_type in ("ASTROLOGY_REPORT", "ASTROLOGY_DEEP_REPORT"):
            result = await asyncio.to_thread(generate_astrology_report_pdf, job_id, payload, fence["attempt"])
        else:
            # Never echo arbitrary payloads back as a "successful" generic job
            # (audit 2026-12-13): unknown types fail visibly.
            raise ValueError(f"Unsupported jobType: {job_type}")

        delivered = await notify_core_api(
            job_id=job_id,
            status="COMPLETED",
            result=result,
            output_file_id=result.get("file_id"),
            **fence,
        )
        logger.info("Job %s completed successfully.", clean(job_id))
        return bool(delivered)
    except Exception as exc:
        logger.exception("Job %s failed with error: %s", clean(job_id), clean(exc))
        if retry_transient and isinstance(exc, UploadFailed):
            return False
        return bool(await notify_core_api(
            job_id=job_id,
            status="FAILED",
            error_message=str(exc),
            **fence,
        ))

@app.get("/health", status_code=status.HTTP_200_OK)
async def health_check():
    """Health check endpoint for PM2 / monitoring."""
    return {
        "status": "UP",
        "service": "nasven-heavy-worker",
        "version": "1.0.0",
        "mode": "sovereign-fastapi-worker",
    }

@app.post(
    "/internal/jobs/dispatch",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(require_internal_secret)],
)
async def dispatch_job(request: JobDispatchRequest, background_tasks: BackgroundTasks):
    """
    Accepts job from Node.js Core API, queues for background processing,
    and returns HTTP 202 Accepted immediately.
    """
    background_tasks.add_task(
        execute_heavy_job,
        request.jobId,
        request.orgId,
        request.jobType,
        request.payload or {},
    )

    return {
        "success": True,
        "message": f"Job {request.jobId} accepted for asynchronous compute",
        "jobId": request.jobId,
        "status": "PROCESSING",
    }

@app.post("/internal/jobs/run", dependencies=[Depends(require_run_auth)])
async def run_job(request: JobDispatchRequest):
    """
    Synchronous run for Cloud Tasks: awaits the job and the Core callback.
    2xx once the outcome (COMPLETED or FAILED) reached Core, so deterministic
    failures are not retried; 503 only when the callback was not delivered, so
    the queue retries (the claim is released first, so the retry claims at once). An object-store upload failure is treated as transient
    (no callback, 503). Other execution errors are deterministic: FAILED, 200.
    Every delivery first claims the job from Core. A COMPLETED or FAILED job is
    skipped (nothing rendered, nothing uploaded), a live lease by another attempt
    answers 503, and a new claim gets a new attempt number, so its object key and
    fencing token differ from any earlier attempt. Bulk import and OCR are not
    idempotent and are refused here. Authentication is app/auth.py (Google ID token
    in iam mode). On timeout the worker thread cannot be cancelled and may still
    finish; its later upload targets its own attempt key and Core rejects its
    callback once FAILED was reported with a newer claim or after reconcile.
    """
    claim: Optional[Dict[str, Any]] = None
    try:
        async with _JOB_CONCURRENCY:
            try:
                claim = await _claim(request.jobId)
            except ClaimUnavailable as exc:
                logger.error("Job %s not claimed: %s", clean(request.jobId), clean(exc))
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Job claim not available"
                )
            if claim is None:
                # COMPLETED, FAILED or unknown in Core: a duplicate or late delivery renders nothing.
                return {"success": True, "jobId": request.jobId, "skipped": True}
            delivered = await asyncio.wait_for(
                _execute_heavy_job_inner(
                    request.jobId, request.orgId, request.jobType, request.payload or {},
                    retry_transient=True, claim=claim,
                ),
                timeout=JOB_TIMEOUT_SECONDS,
            )
    except asyncio.TimeoutError:
        logger.error("Job %s exceeded %ss", clean(request.jobId), JOB_TIMEOUT_SECONDS)
        delivered = bool(await notify_core_api(
            job_id=request.jobId, status="FAILED", error_message="Job timed out",
            claim_token=claim["claimToken"], attempt=claim["attempt"],
        ))
    if not delivered:
        # Transient failure: hand the lease back, otherwise every queue retry (10 s, 20 s)
        # would meet LEASE_HELD (300 s) and the job would stay PENDING until a reconcile.
        if claim:
            await release_claim(request.jobId, claim["claimToken"], claim["attempt"])
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Callback to Core API not delivered",
        )
    return {"success": True, "jobId": request.jobId}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=HOST, port=PORT, reload=False)
