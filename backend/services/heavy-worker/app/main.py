"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Standalone Python 3.11+ FastAPI Heavy Compute Worker on Port 8000
CPU-Intensive Tasks: PDF Rendering, OCR Extraction, Bulk Data Imports, AI/Astrology
"""

import asyncio
import hmac
import logging
from typing import Any, Dict, Optional
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, status
from pydantic import BaseModel

from .config import HOST, INTERNAL_WORKER_SECRET, PORT
from .services.callback import notify_core_api
from .tasks.data_tasks import (
    process_bulk_import,
    process_ocr_extract,
)
from .tasks.pdf_tasks import generate_invoice_pdf, generate_astrology_report_pdf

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

# Bounded concurrency (audit 2026-12-13): BackgroundTasks otherwise run on an
# unbounded thread pool — a burst of PDF jobs could saturate CPU/disk and
# starve every tenant. Excess jobs wait in the event loop queue instead.
_JOB_CONCURRENCY = asyncio.Semaphore(2)

class JobDispatchRequest(BaseModel):
    jobId: str
    orgId: str
    jobType: str
    payload: Optional[Dict[str, Any]] = None

async def execute_heavy_job(job_id: str, org_id: str, job_type: str, payload: Dict[str, Any]):
    """Concurrency-bounded entry point used by the dispatch endpoint."""
    async with _JOB_CONCURRENCY:
        await _execute_heavy_job_inner(job_id, org_id, job_type, payload)


async def _execute_heavy_job_inner(job_id: str, org_id: str, job_type: str, payload: Dict[str, Any]):
    """
    Executes CPU-heavy operations asynchronously in the background
    and notifies Node.js Core API upon conclusion.
    """
    logger.info(f"Starting async processing for job {job_id} (type: {job_type})")
    try:
        if job_type in ("PDF_INVOICE", "PDF_REPORT"):
            result = await asyncio.to_thread(generate_invoice_pdf, job_id, payload)
        elif job_type == "BULK_IMPORT":
            result = await asyncio.to_thread(process_bulk_import, job_id, payload)
        elif job_type == "OCR_EXTRACT":
            result = await asyncio.to_thread(process_ocr_extract, job_id, payload)
        elif job_type in ("ASTROLOGY_REPORT", "ASTROLOGY_DEEP_REPORT"):
            result = await asyncio.to_thread(generate_astrology_report_pdf, job_id, payload)
        else:
            # Never echo arbitrary payloads back as a "successful" generic job
            # (audit 2026-12-13): unknown types fail visibly.
            raise ValueError(f"Unsupported jobType: {job_type}")

        await notify_core_api(
            job_id=job_id,
            status="COMPLETED",
            result=result,
            output_file_id=result.get("file_id"),
        )
        logger.info(f"Job {job_id} completed successfully.")
    except Exception as exc:
        logger.exception(f"Job {job_id} failed with error: {exc}")
        await notify_core_api(
            job_id=job_id,
            status="FAILED",
            error_message=str(exc),
        )

@app.get("/health", status_code=status.HTTP_200_OK)
async def health_check():
    """Health check endpoint for PM2 / monitoring."""
    return {
        "status": "UP",
        "service": "nasven-heavy-worker",
        "version": "1.0.0",
        "mode": "sovereign-fastapi-worker",
    }

@app.post("/internal/jobs/dispatch", status_code=status.HTTP_202_ACCEPTED)
async def dispatch_job(
    request: JobDispatchRequest,
    background_tasks: BackgroundTasks,
    x_internal_secret: Optional[str] = Header(None, alias="X-Internal-Secret"),
):
    """
    Accepts job from Node.js Core API, queues for background processing,
    and returns HTTP 202 Accepted immediately.
    """
    if not x_internal_secret or not hmac.compare_digest(x_internal_secret, INTERNAL_WORKER_SECRET):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Invalid internal secret",
        )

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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=HOST, port=PORT, reload=False)
