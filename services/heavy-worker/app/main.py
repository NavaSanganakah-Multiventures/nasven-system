"""
NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
Python Heavy Worker Service (FastAPI)
Handles non-blocking background workloads: PDF generation, OCR, Bulk processing.
"""

import os
import time
from fastapi import FastAPI, BackgroundTasks, Header, HTTPException, status
from pydantic import BaseModel, Field
import requests

app = FastAPI(
    title="Nasven Heavy Worker",
    version="1.0.0",
    description="Dedicated heavy compute background worker for Nasven Suite",
)

INTERNAL_SECRET = os.getenv("INTERNAL_WORKER_SECRET", "nasven-internal-worker-secret-key")
CORE_API_URL = os.getenv("CORE_API_URL", "http://127.0.0.1:3000")


class JobDispatchRequest(BaseModel):
    jobId: str
    orgId: str
    jobType: str
    payload: dict = Field(default_factory=dict)


def process_background_task(job_id: str, org_id: str, job_type: str, payload: dict):
    """
    Executes heavy tasks (PDF, OCR, Bulk Import) asynchronously
    without blocking the API server or client.
    """
    print(f"[WORKER] Starting background task {job_id} ({job_type}) for Org {org_id}")
    time.sleep(1.5)  # Simulate compute work

    result_data = {
        "processedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "summary": f"Successfully completed {job_type}",
        "details": payload,
    }

    # Notify Node.js Core API upon completion
    callback_payload = {
        "jobId": job_id,
        "status": "COMPLETED",
        "result": result_data,
        "outputFileId": f"file_{int(time.time())}_output",
        "errorMessage": None,
    }

    try:
        requests.post(
            f"{CORE_API_URL}/api/v1/jobs/internal/callback",
            headers={
                "Content-Type": "application/json",
                "X-Internal-Secret": INTERNAL_SECRET,
            },
            json=callback_payload,
            timeout=5,
        )
        print(f"[WORKER] Job {job_id} callback delivered successfully.")
    except Exception as exc:
        print(f"[WORKER] Callback delivery failed: {exc}")


@app.get("/health")
def health():
    return {
        "status": "UP",
        "service": "nasven-heavy-worker",
        "company": "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
    }


@app.post("/internal/jobs/dispatch", status_code=status.HTTP_202_ACCEPTED)
def dispatch_job(
    request: JobDispatchRequest,
    background_tasks: BackgroundTasks,
    x_internal_secret: str = Header(..., alias="X-Internal-Secret"),
):
    if x_internal_secret != INTERNAL_SECRET:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid internal worker secret",
        )

    # Offload heavy execution to background thread/task
    background_tasks.add_task(
        process_background_task,
        request.jobId,
        request.orgId,
        request.jobType,
        request.payload,
    )

    return {
        "status": "ACCEPTED",
        "jobId": request.jobId,
        "message": "Task queued for asynchronous background computation",
    }
