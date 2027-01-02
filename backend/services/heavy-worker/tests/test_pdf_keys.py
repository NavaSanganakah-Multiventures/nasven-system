"""
Offline test: deterministic object keys per job and the upload requirement.
Run from backend/services/heavy-worker: python3 -IB tests/test_pdf_keys.py
"""

import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["STORAGE_VAULT_PATH"] = tempfile.mkdtemp()

from app import config  # noqa: E402
from app.tasks import pdf_tasks  # noqa: E402

failures = 0


def check(cond, label):
    global failures
    print(("[PASS] " if cond else "[FAIL] ") + label)
    if not cond:
        failures += 1


uploads = []
pdf_tasks.upload_file = lambda path, key, *a, **k: uploads.append(key) or True
payload = {"invoiceId": "INV-1", "customerName": "A", "totalAmount": 10}

first = pdf_tasks.generate_invoice_pdf("job-1", payload)
pdf_tasks.time.sleep(1.1)
second = pdf_tasks.generate_invoice_pdf("job-1", payload)
other = pdf_tasks.generate_invoice_pdf("job-2", payload)
check(first["storage_key"] == second["storage_key"], "invoice key is stable across retries of one job")
check(first["storage_key"] != other["storage_key"], "invoice key differs between jobs")
check(first["storage_key"].endswith("invoice_INV-1_job-1.pdf"), "invoice key carries the job id")

pdf_tasks.upload_file = lambda *a, **k: False
config.WORKER_REQUIRE_UPLOAD = False
check(pdf_tasks.generate_invoice_pdf("job-3", payload)["storage_driver"] == "vps_local_disk", "VPS: failed upload still falls back to local disk")
config.WORKER_REQUIRE_UPLOAD = True
left = Path(os.environ["STORAGE_VAULT_PATH"]) / "private" / "invoices" / "invoice_INV-1_job-3.pdf"
try:
    pdf_tasks.generate_invoice_pdf("job-3", payload)
    check(False, "required upload failure raises")
except pdf_tasks.UploadFailed:
    check(True, "required upload failure raises UploadFailed")
check(not left.exists(), "required upload failure leaves no local file behind")

# Local copy is removed after a successful upload (PII), kept when nothing was uploaded.
pdf_tasks.upload_file = lambda *a, **k: True
config.WORKER_REQUIRE_UPLOAD = True
done = pdf_tasks.generate_invoice_pdf("job-4", payload)
check(not Path(done["file_path"]).exists(), "invoice: local file removed after a successful upload")
pdf_tasks.upload_file = lambda *a, **k: False
config.WORKER_REQUIRE_UPLOAD = False
kept = pdf_tasks.generate_invoice_pdf("job-5", payload)
check(Path(kept["file_path"]).exists(), "invoice: local file kept when nothing was uploaded (VPS vault)")
pdf_tasks._render_horoscope_pdf = lambda html, path: Path(path).write_bytes(b"%PDF-1.4" + b"0" * 20000)
pdf_tasks.render_horoscope_html = lambda payload: "<html></html>"
pdf_tasks.upload_file = lambda *a, **k: True
astro = pdf_tasks.generate_astrology_report_pdf("job-6", {"nativeName": "T"})
check(not Path(astro["file_path"]).exists(), "astrology: local file removed after a successful upload")
pdf_tasks.upload_file = lambda *a, **k: False
astro2 = pdf_tasks.generate_astrology_report_pdf("job-7", {"nativeName": "T"})
check(Path(astro2["file_path"]).exists(), "astrology: local file kept when nothing was uploaded")

print(f"\n===== RESULT: {failures} failed =====")
sys.exit(1 if failures else 0)
