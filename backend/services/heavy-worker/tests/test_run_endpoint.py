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
os.environ["WORKER_OIDC_AUDIENCE"] = "https://worker.example.run.app"
os.environ["WORKER_EXPECTED_INVOKER_SA"] = "core-run@nasven.iam.gserviceaccount.com"

# Stub heavy task modules before the app imports them.
runs = []


class UploadFailed(RuntimeError):
    pass


def _fake_pdf(job_id, payload, attempt=1):
    runs.append((job_id, attempt))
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

from app import auth, config, main  # noqa: E402

calls = []
deliver = {"ok": True}


async def _fake_notify(**kwargs):
    calls.append(kwargs)
    return deliver["ok"]


main.notify_core_api = _fake_notify
claim_state = {"state": "CLAIMED", "raise": False}
claim_calls = []


async def _fake_claim(job_id):
    claim_calls.append(job_id)
    if claim_state["raise"]:
        raise main.ClaimUnavailable("core down")
    if claim_state["state"] == "CLAIMED":
        return {"state": "CLAIMED", "claimToken": "tok-" + str(len(claim_calls)), "attempt": len(claim_calls)}
    return {"state": claim_state["state"]}


main.claim_job = _fake_claim
releases = []


async def _fake_release(job_id, claim_token, attempt):
    releases.append((job_id, claim_token, attempt))
    return True


main.release_claim = _fake_release
client = TestClient(main.app)
SECRET = {"X-Internal-Secret": "test-run-secret-0123456789"}
AUD = "https://worker.example.run.app"
CORE_SA = "core-run@nasven.iam.gserviceaccount.com"
# Fake Google verifier: token text selects the claims it "verified".
GOOD = {"iss": "https://accounts.google.com", "aud": AUD, "email": CORE_SA, "email_verified": True}
TOKENS = {
    "good": GOOD,
    "other-sa": {**GOOD, "email": "nasven-worker-prod-deploy@nasven.iam.gserviceaccount.com"},
    "unverified": {**GOOD, "email_verified": False},
    "bad-issuer": {**GOOD, "iss": "https://evil.example"},
    "bad-aud": {**GOOD, "aud": "https://other.example.run.app"},
}


def _fake_verify(token, audience):
    if token == "transport":
        raise auth.VerifierUnavailable("certs unreachable")
    if token not in TOKENS:
        raise ValueError("bad token")
    return TOKENS[token]


auth.verify_google_id_token = _fake_verify
TASKS = {"Authorization": "Bearer good"}
BODY = {"jobId": "j1", "orgId": "o1", "jobType": "PDF_INVOICE", "payload": {}}

failures = 0


def check(cond, label):
    global failures
    print(("[PASS] " if cond else "[FAIL] ") + label)
    if not cond:
        failures += 1


check(client.post("/internal/jobs/run", json=BODY).status_code == 403, "rejects without auth")
check(claim_calls == [], "unauthenticated calls never claim")
for label, headers in {
    "a forged queue header alone": {"X-CloudTasks-QueueName": "nasven-jobs"},
    "the internal secret in iam mode": SECRET,
    "a token for another invoker account (deployer)": {"Authorization": "Bearer other-sa"},
    "an unverified email": {"Authorization": "Bearer unverified"},
    "a wrong issuer": {"Authorization": "Bearer bad-issuer"},
    "a wrong audience": {"Authorization": "Bearer bad-aud"},
    "an unparseable token": {"Authorization": "Bearer garbage"},
    "a non-bearer scheme": {"Authorization": "Basic good"},
    "a non-ASCII secret header": {"X-Internal-Secret": "caf\u00e9".encode("latin-1")},
}.items():
    check(client.post("/internal/jobs/run", json=BODY, headers=headers).status_code == 403, f"rejects {label}")
check(client.post("/internal/jobs/run", json=BODY, headers={"Authorization": "Bearer transport"}).status_code == 503,
      "certificate fetch failure: 503 so the queue retries")
leak = client.post("/internal/jobs/run", json={"jobId": "SECRET-BIRTH-DATA"})
check(leak.status_code == 403 and "SECRET-BIRTH-DATA" not in leak.text, "auth runs before validation: no 422 echo to unauthenticated callers")
bad = client.post("/internal/jobs/run", json={"jobId": "SECRET-BIRTH-DATA"}, headers=TASKS)
check(bad.status_code == 422 and "SECRET-BIRTH-DATA" not in bad.text, "422 for authenticated callers does not echo the input")
check(
    client.post("/internal/jobs/dispatch", json=BODY, headers={"X-Internal-Secret": "caf\u00e9".encode("latin-1")}).status_code == 403,
    "dispatch: non-ASCII secret header gives 403, not 500",
)
for label, field, value in (("a newline in jobId", "jobId", "j1\nINFO forged"), ("a space in jobId", "jobId", "j 1"),
                            ("a control character in orgId", "orgId", "o1\r"), ("a newline in jobType", "jobType", "PDF_INVOICE\n")):
    resp = client.post("/internal/jobs/run", json={**BODY, field: value}, headers=TASKS)
    check(resp.status_code == 422, f"log injection guard: {label} is rejected")
check(calls == [] and runs == [], "rejected calls run nothing")

r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r.status_code == 200 and calls[-1]["status"] == "COMPLETED", "valid Core ID token: 200 and COMPLETED callback")
check(calls[-1]["claim_token"].startswith("tok-") and calls[-1]["attempt"] == runs[-1][1], "callback carries the claim token and the attempt the job rendered with")

r = client.post("/internal/jobs/run", json={**BODY, "jobId": "j2", "payload": {"boom": True}}, headers=TASKS)
check(r.status_code == 200 and calls[-1]["status"] == "FAILED", "job failure with delivered callback: 200")

r = client.post("/internal/jobs/run", json={**BODY, "jobType": "NOPE"}, headers=TASKS)
check(r.status_code == 200 and calls[-1]["status"] == "FAILED", "unsupported job type: 200 FAILED")

before = len(calls)
r = client.post("/internal/jobs/run", json={**BODY, "payload": {"upload_fails": True}}, headers=TASKS)
check(r.status_code == 503 and len(calls) == before, "upload failure: 503 and no callback so the queue retries")
check(len(releases) == 1 and releases[-1][0] == "j1" and releases[-1][1] == f"tok-{len(claim_calls)}" and releases[-1][2] == len(claim_calls),
      "upload failure releases the claim with its token and attempt (review v1 #2)")
r = client.post("/internal/jobs/dispatch", json={**BODY, "payload": {"upload_fails": True}}, headers=SECRET)
check(r.status_code == 202, "dispatch path accepts the job as before")

# Claim handling: duplicate or late deliveries render and upload nothing.
for state in ("COMPLETED", "FAILED", "NOT_FOUND"):
    claim_state["state"] = state
    runs_before, calls_before = len(runs), len(calls)
    r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
    check(r.status_code == 200 and len(runs) == runs_before and len(calls) == calls_before,
          f"job already {state} in Core: 200, no render, no callback")
claim_state["state"] = "LEASE_HELD"
runs_before, calls_before = len(runs), len(calls)
check(client.post("/internal/jobs/run", json=BODY, headers=TASKS).status_code == 503 and len(runs) == runs_before and len(calls) == calls_before,
      "lease held by another attempt: 503 so the queue retries, nothing rendered")
claim_state["raise"] = True
claim_state["state"] = "CLAIMED"
runs_before = len(runs)
check(client.post("/internal/jobs/run", json=BODY, headers=TASKS).status_code == 503 and len(runs) == runs_before,
      "claim unavailable: 503 and nothing rendered")
claim_state["raise"] = False
for unsafe in ("BULK_IMPORT", "OCR_EXTRACT"):
    runs_before = len(runs)
    r = client.post("/internal/jobs/run", json={**BODY, "jobType": unsafe}, headers=TASKS)
    check(r.status_code == 200 and len(runs) == runs_before and calls[-1]["status"] == "FAILED",
          f"{unsafe} is refused on the queue path")

deliver["ok"] = False
released_before = len(releases)
r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r.status_code == 503, "callback not delivered (COMPLETED): 503 so Tasks retries")
check(len(releases) == released_before + 1, "undelivered callback releases the claim")
r = client.post("/internal/jobs/run", json={**BODY, "payload": {"boom": True}}, headers=TASKS)
check(r.status_code == 503, "callback not delivered (FAILED): 503")
check(len(releases) == released_before + 2, "undelivered FAILED callback releases the claim")

deliver["ok"] = True
before = len(calls)
r1 = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
r2 = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r1.status_code == 200 and r2.status_code == 200 and len(calls) == before + 2, "two claimed deliveries both finish")
claim_state["state"] = "COMPLETED"
before, runs_before = len(calls), len(runs)
r1 = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
r2 = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r1.status_code == 200 and r2.status_code == 200 and len(calls) == before and len(runs) == runs_before,
      "duplicate delivery after COMPLETED renders and reports nothing")
claim_state["state"] = "CLAIMED"
check(len(releases) == released_before + 2, "successful and skipped deliveries never release")

config.WORKER_OIDC_AUDIENCE = ""
check(
    client.post("/internal/jobs/run", json=BODY, headers=TASKS).status_code == 403,
    "iam mode without a configured audience rejects everything",
)
config.WORKER_OIDC_AUDIENCE = AUD
config.WORKER_RUN_AUTH = "secret"
check(client.post("/internal/jobs/run", json=BODY, headers=TASKS).status_code == 403, "secret mode rejects ID tokens")
check(client.post("/internal/jobs/run", json=BODY, headers=SECRET).status_code == 200, "secret mode accepts the internal secret")

main.JOB_TIMEOUT_SECONDS = 0.05
claim_state["state"] = "CLAIMED"
config.WORKER_RUN_AUTH = "iam"


async def _slow(*args, **kwargs):
    import asyncio

    await asyncio.sleep(1)
    return True


main._execute_heavy_job_inner = _slow
r = client.post("/internal/jobs/run", json=BODY, headers=TASKS)
check(r.status_code == 200 and calls[-1]["error_message"] == "Job timed out", "timeout reports FAILED, 200")
check(calls[-1]["claim_token"].startswith("tok-") and calls[-1]["attempt"] >= 1, "timeout FAILED callback carries the claim")

# The real verifier wrapper: transport errors are transient, other errors are rejections.
from google.auth import exceptions as gexc  # noqa: E402
from google.oauth2 import id_token as gid  # noqa: E402

seen = {}


def _patched(token, request, audience=None, **kw):
    seen["audience"] = audience
    if token == "net":
        raise gexc.TransportError("down")
    if token == "bad":
        raise ValueError("Could not verify token signature")
    return GOOD


gid.verify_oauth2_token = _patched
try:
    auth._verify_google_id_token("net", AUD)
    check(False, "transport error raises VerifierUnavailable")
except auth.VerifierUnavailable:
    check(True, "transport error raises VerifierUnavailable")
check(auth._verify_google_id_token("ok", AUD) == GOOD and seen["audience"] == AUD, "real wrapper passes the audience to google-auth")
auth.verify_google_id_token = auth._verify_google_id_token
config.WORKER_RUN_AUTH = "iam"
check(client.post("/internal/jobs/run", json=BODY, headers={"Authorization": "Bearer bad"}).status_code == 403, "failed signature check: 403")
check(client.post("/internal/jobs/run", json=BODY, headers={"Authorization": "Bearer ok"}).status_code == 200, "verified token through the real wrapper: 200")

print(f"\n===== RESULT: {failures} failed =====")
sys.exit(1 if failures else 0)
