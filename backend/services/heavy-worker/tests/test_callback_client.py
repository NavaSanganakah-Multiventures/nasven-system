"""
Offline test: worker -> Core claim and callback client, and R2 no-overwrite.
Run from backend/services/heavy-worker: python3 -IB tests/test_callback_client.py
Secrets are generated at runtime.
"""

import asyncio
import hashlib
import hmac
import json
import os
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
SECRET = secrets.token_hex(16)
os.environ["INTERNAL_WORKER_SECRET"] = SECRET

import httpx  # noqa: E402
from app import config  # noqa: E402
from app.services import callback, r2_storage  # noqa: E402

failures = 0


def check(cond, label):
    global failures
    print(("[PASS] " if cond else "[FAIL] ") + label)
    if not cond:
        failures += 1


sent = []
reply = {"status": 200, "json": {}, "raise": False}


class FakeClient:
    def __init__(self, *a, **k):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    async def post(self, url, content=None, headers=None):
        if reply["raise"]:
            raise httpx.ConnectError("down")
        sent.append({"url": url, "body": content, "headers": headers})
        return httpx.Response(reply["status"], json=reply["json"])


callback.httpx.AsyncClient = FakeClient
token_calls = []
callback.fetch_id_token = lambda audience: token_calls.append(audience) or "id-token-" + secrets.token_hex(4)
config.CORE_API_URL = "https://core.example.run.app/"
config.CALLBACK_AUDIENCE = "https://core.example.run.app"


def expected_sig(job_id, claim, raw):
    msg = f"{job_id}\n{claim}\n{hashlib.sha256(raw).hexdigest()}".encode()
    return hmac.new(SECRET.encode(), msg, hashlib.sha256).hexdigest()


def run(coro):
    return asyncio.run(coro)


# secret mode: HMAC only, no bearer
config.WORKER_CALLBACK_AUTH = "secret"
reply.update(status=200, json={"state": "CLAIMED", "claimToken": "t" * 64, "attempt": 2})
claim = run(callback.claim_job("job-1"))
req = sent[-1]
check(claim == {"state": "CLAIMED", "claimToken": "t" * 64, "attempt": 2}, "claim returns token and attempt")
check(req["url"] == "https://core.example.run.app/api/v1/jobs/internal/claim", "claim url")
check(req["headers"]["X-Callback-Signature"] == expected_sig("job-1", "", req["body"]), "claim is signed over job id and body")
check("Authorization" not in req["headers"] and "X-Internal-Secret" not in req["headers"],
      "secret mode sends no bearer and never the shared secret itself")

ok = run(callback.notify_core_api("job-1", "COMPLETED", {"sha256": "a" * 64}, claim_token="t" * 64, attempt=2))
req = sent[-1]
body = json.loads(req["body"])
check(ok and body["claimToken"] == "t" * 64 and body["attempt"] == 2 and body["result"]["sha256"] == "a" * 64,
      "callback carries claim token, attempt and checksum")
check(req["headers"]["X-Callback-Signature"] == expected_sig("job-1", "t" * 64, req["body"]), "callback signature binds job, claim and body")
check(SECRET not in req["body"].decode() and SECRET not in json.dumps(req["headers"]), "shared secret never on the wire")

# iam mode: Google ID token with Core as audience, plus the HMAC
config.WORKER_CALLBACK_AUTH = "iam"
run(callback.notify_core_api("job-1", "FAILED", error_message="x", claim_token="t" * 64, attempt=2))
check(sent[-1]["headers"]["Authorization"].startswith("Bearer id-token-") and token_calls[-1] == "https://core.example.run.app",
      "iam mode sends an ID token for the Core audience")
check("X-Callback-Signature" in sent[-1]["headers"], "iam mode still signs")

# 409 is final for this worker, 5xx and transport errors are retried
for code, expected in ((409, True), (403, False), (500, False), (503, False)):
    reply.update(status=code, json={})
    check(run(callback.notify_core_api("job-1", "COMPLETED", claim_token="t", attempt=1)) is expected, f"callback HTTP {code} -> delivered={expected}")
reply["raise"] = True
check(run(callback.notify_core_api("job-1", "COMPLETED", claim_token="t", attempt=1)) is False, "transport error: not delivered")
try:
    run(callback.claim_job("job-1"))
    check(False, "claim transport error raises")
except callback.ClaimUnavailable:
    check(True, "claim transport error raises ClaimUnavailable")
reply["raise"] = False

for state in ("COMPLETED", "FAILED", "NOT_FOUND"):
    reply.update(status=200, json={"state": state})
    check(run(callback.claim_job("job-1")) == {"state": state}, f"claim state {state}")
reply.update(status=409, json={"success": False, "state": "LEASE_HELD"})
check(run(callback.claim_job("job-1")) == {"state": "LEASE_HELD"}, "409 LEASE_HELD")
for status, js in ((403, {}), (500, {}), (200, {"state": "CLAIMED"}), (200, {"state": "WHAT"})):
    reply.update(status=status, json=js)
    try:
        run(callback.claim_job("job-1"))
        check(False, f"claim HTTP {status} {js} raises")
    except callback.ClaimUnavailable:
        check(True, f"claim HTTP {status} {js} raises ClaimUnavailable")

# release: signed over the claim, best effort, never raises
reply.update(status=200, json={"success": True, "released": True})
check(run(callback.release_claim("job-1", "t" * 64, 2)) is True, "release succeeds on HTTP 200")
req = sent[-1]
check(req["url"] == "https://core.example.run.app/api/v1/jobs/internal/release", "release url")
check(json.loads(req["body"]) == {"jobId": "job-1", "claimToken": "t" * 64, "attempt": 2}, "release body carries job, token and attempt")
check(req["headers"]["X-Callback-Signature"] == expected_sig("job-1", "t" * 64, req["body"]), "release is signed over job, claim and body")
reply.update(status=500, json={})
check(run(callback.release_claim("job-1", "t" * 64, 2)) is False, "release HTTP 500 -> False")
reply["raise"] = True
check(run(callback.release_claim("job-1", "t" * 64, 2)) is False, "release transport error -> False, no exception")
reply["raise"] = False

# R2: a committed object is never overwritten
from botocore.exceptions import ClientError  # noqa: E402


class FakeS3:
    def __init__(self, existing):
        self.existing, self.puts = existing, []

    def head_object(self, Bucket, Key):
        if Key in self.existing:
            return {}
        raise ClientError({"Error": {"Code": "404"}}, "HeadObject")

    def upload_file(self, path, bucket, key, ExtraArgs=None):
        self.puts.append(key)


fake = FakeS3({"private/invoices/taken_a1.pdf"})
r2_storage.r2_enabled = lambda: True
r2_storage._get_client = lambda: fake
check(r2_storage.upload_file(Path("x.pdf"), "private/invoices/taken_a1.pdf") is False and fake.puts == [],
      "existing object: no overwrite, upload reports False")
check(r2_storage.upload_file(Path("x.pdf"), "private/invoices/new_a2.pdf") is True and fake.puts == ["private/invoices/new_a2.pdf"],
      "new key is written")


class BrokenHead(FakeS3):
    def head_object(self, Bucket, Key):
        raise ClientError({"Error": {"Code": "500"}}, "HeadObject")


broken = BrokenHead(set())
r2_storage._get_client = lambda: broken
check(r2_storage.upload_file(Path("x.pdf"), "k") is False and broken.puts == [], "head failure: nothing written")

print(f"\n===== RESULT: {failures} failed =====")
sys.exit(1 if failures else 0)
