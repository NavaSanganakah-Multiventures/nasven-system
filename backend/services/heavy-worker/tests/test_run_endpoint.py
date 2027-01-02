"""
Offline test for POST /internal/jobs/run (Cloud Tasks synchronous path).

Job handlers and the Core callback are stubbed, so WeasyPrint, R2 and Core are
not needed. Run from backend/services/heavy-worker:
    python3 -IB tests/test_run_endpoint.py
Requires fastapi, httpx and pydantic (see requirements.txt).
"""

import os
import sys
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["INTERNAL_WORKER_SECRET"] = "test-run-secret-0123456789"
os.environ["WORKER_RUN_AUTH"] = "iam"
os.environ["WORKER_EXPECTED_QUEUE"] = "nasven-heavy-jobs"

# Stub heavy task modules before the app imports them.
runs = []


class UploadFailed(RuntimeError):
    pass


def _fake_pdf(job_id, payload):
    runs.append(job_id)
    if payload.get("boom"):
        raise RuntimeError("render failed")
    if payload.get("upload_fails"):
        raise UploadFailed("upload failed")
    return {"file_name": f"f_{job_id}.pdf", "file_size": 1}


for name, attrs in {
    "app.tasks.pdf_tasks": ["generate_invoice_pdf", "generate_astrology_report_pdf"],
    "app.tasks.data_tasks": ["process_bulk_import", "process_ocr_extract"],
}.items():
    mod = types.ModuleType(name)
    for attr in attrs:
        setattr(mod, attr, _fake_pdf)
    if name == "app.tasks.pdf_tasks":
        mod.UploadFailed = UploadFailed
    sys.modules[name] = mod

from fastapi.testclient import TestClient  # noqa: E402

from app import main  # noqa: E402

calls = []
deliver = {"ok": True}


async def _fake_notify(**kwargs):
    calls.append(kwargs)
    return deliver["ok"]


main.notify_core_api = _fake_notify
client = TestClient(main.app)
SECRET = {"X-Internal-Secret": "test-run-secret-0123456789"}
TASKS = {"X-CloudTasks-QueueName": "nasven-heavy-jobs"}
BODY = {"jobId": "j1", "orgId": "o1", "jobType": "PDF_INVOICE", "payload": {}}

failures = 0


def check(cond, label):
    global failures
    print(("[PASS] " if cond else "[FAIL] ") + label)
    if not cond:
        failures += 1


check(client.post("/internal/jobs/run", json=BODY).status_code == 403, "rejects without auth")
check(
    client.post("/internal/jobs/run", json=BODY, headers={"X-CloudTasks-QueueName": "other-queue"}).status_code == 403,
    "rejects a forged queue header with the wrong queue name",
)
check(
    client.post("/internal/jobs/run", json=BODY, headers={"X-CloudTasks-QueueName": "nasven-heavy-job\u00e9".encode("latin-1")}).status_code == 403,
    "rejects a non-ASCII queue header without a server error",
)
check(
    client.post("/internal/jobs/run", json=BODY, headers={"X-Internal-Secret": "wrong"}).status_code == 403,
    "rejects wrong secret",
)
check(calls == [] and runs == [], "rejected calls run nothing")

r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r.status_code == 200 and calls[-1]["status"] == "COMPLETED", "Cloud Tasks headers: 200 and COMPLETED callback")

r = client.post("/internal/jobs/run", json=BODY, headers=SECRET)
check(r.status_code == 200, "internal secret accepted")

r = client.post("/internal/jobs/run", json={**BODY, "jobId": "j2", "payload": {"boom": True}}, headers=TASKS)
check(r.status_code == 200 and calls[-1]["status"] == "FAILED", "job failure with delivered callback: 200")

r = client.post("/internal/jobs/run", json={**BODY, "jobType": "NOPE"}, headers=TASKS)
check(r.status_code == 200 and calls[-1]["status"] == "FAILED", "unsupported job type: 200 FAILED")

before = len(calls)
r = client.post("/internal/jobs/run", json={**BODY, "payload": {"upload_fails": True}}, headers=TASKS)
check(r.status_code == 503 and len(calls) == before, "upload failure: 503 and no callback so the queue retries")
r = client.post("/internal/jobs/dispatch", json={**BODY, "payload": {"upload_fails": True}}, headers=SECRET)
check(r.status_code == 202, "dispatch path accepts the job as before")

deliver["ok"] = False
r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r.status_code == 503, "callback not delivered (COMPLETED): 503 so Tasks retries")
r = client.post("/internal/jobs/run", json={**BODY, "payload": {"boom": True}}, headers=TASKS)
check(r.status_code == 503, "callback not delivered (FAILED): 503")

deliver["ok"] = True
before = len(calls)
r1 = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
r2 = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r1.status_code == 200 and r2.status_code == 200 and len(calls) == before + 2, "duplicate delivery is safe")

main.WORKER_EXPECTED_QUEUE = ""
check(
    client.post("/internal/jobs/run", json=BODY, headers=TASKS).status_code == 403,
    "iam mode with no expected queue configured accepts only the secret",
)
main.WORKER_EXPECTED_QUEUE = "nasven-heavy-jobs"
main.WORKER_RUN_AUTH = "secret"
check(
    client.post("/internal/jobs/run", json=BODY, headers=TASKS).status_code == 403,
    "Cloud Tasks headers alone rejected when WORKER_RUN_AUTH=secret",
)

main.JOB_TIMEOUT_SECONDS = 0.05
main.WORKER_RUN_AUTH = "iam"


async def _slow(*args, **kwargs):
    import asyncio

    await asyncio.sleep(1)
    return True


main._execute_heavy_job_inner = _slow
r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r.status_code == 200 and calls[-1]["error_message"] == "Job timed out", "timeout reports FAILED, 200")

print(f"\n===== RESULT: {failures} failed =====")
sys.exit(1 if failures else 0)
