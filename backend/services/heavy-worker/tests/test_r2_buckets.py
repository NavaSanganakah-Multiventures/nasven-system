"""
Offline test: two-bucket routing. `public/` keys -> public bucket, every other
key (invoices, private reports) -> the private bucket; public keys fail closed
without a public bucket.
Run from backend/services/heavy-worker: python3 -IB tests/test_r2_buckets.py
"""

import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["STORAGE_VAULT_PATH"] = tempfile.mkdtemp()

from app.services import r2_storage  # noqa: E402
from app.tasks import pdf_tasks  # noqa: E402

failures = 0


def check(cond, label):
    global failures
    print(("[PASS] " if cond else "[FAIL] ") + label)
    if not cond:
        failures += 1


class FakeS3:
    def __init__(self):
        self.puts = []  # (bucket, key)

    def head_object(self, Bucket, Key):
        from botocore.exceptions import ClientError

        raise ClientError({"Error": {"Code": "404"}}, "HeadObject")

    def upload_file(self, path, bucket, key, ExtraArgs=None):
        self.puts.append((bucket, key))


def configure(public_bucket, transitional=False):
    r2_storage.R2_BUCKET = "fixture-private"
    r2_storage.R2_PUBLIC_BUCKET = public_bucket
    r2_storage.R2_SINGLE_BUCKET_TRANSITIONAL = transitional
    r2_storage.R2_PUBLIC_BASE_URL = "https://files.fixture.invalid"
    fake = FakeS3()
    r2_storage.r2_enabled = lambda: True
    r2_storage._get_client = lambda: fake
    return fake


fake = configure("fixture-public")
check(r2_storage.upload_file(Path("x.pdf"), "public/astrology_reports/a.pdf") is True
      and fake.puts == [("fixture-public", "public/astrology_reports/a.pdf")], "public key -> public bucket")
fake.puts.clear()
check(r2_storage.upload_file(Path("x.pdf"), "private/invoices/i.pdf") is True
      and fake.puts == [("fixture-private", "private/invoices/i.pdf")], "private key -> private bucket")
fake.puts.clear()
check(r2_storage.upload_file(Path("x.pdf"), "private/astrology_reports/r.pdf") is True
      and fake.puts == [("fixture-private", "private/astrology_reports/r.pdf")], "private report -> private bucket")

fake = configure("")
check(r2_storage.upload_file(Path("x.pdf"), "public/astrology_reports/a.pdf") is False and fake.puts == [],
      "no public bucket: public upload fails closed, nothing written")
check(r2_storage.upload_file(Path("x.pdf"), "private/invoices/i.pdf") is True
      and fake.puts == [("fixture-private", "private/invoices/i.pdf")], "no public bucket: private upload still works")

fake = configure("fixture-private")
check(r2_storage.upload_file(Path("x.pdf"), "public/a.pdf") is False and fake.puts == [],
      "public bucket equal to private bucket is refused")

fake = configure("", transitional=True)
check(r2_storage.upload_file(Path("x.pdf"), "public/a.pdf") is True and fake.puts == [("fixture-private", "public/a.pdf")],
      "explicit transitional switch: public key uses the single bucket")

configure("fixture-public")
check(r2_storage.public_url("public/x/a.pdf") == "https://files.fixture.invalid/public/x/a.pdf", "public key gets the public base URL")
check(r2_storage.public_url("private/x/a.pdf") is None, "private key never gets a public URL")

for label, pub_bucket, transitional in (("no public bucket", "", False), ("transitional single bucket", "", True),
                                        ("public bucket equals private", "fixture-private", False)):
    configure(pub_bucket, transitional)
    check(r2_storage.public_url("public/x/a.pdf") is None, f"{label}: no public URL (caller falls back to the local link)")

# End to end through the PDF task: a private horoscope lands in the private bucket.
fake = configure("fixture-public")
pdf_tasks.upload_file = r2_storage.upload_file
pdf_tasks._render_horoscope_pdf = lambda html, path: Path(path).write_bytes(b"%PDF-1.4 fixture")
pdf_tasks.render_horoscope_html = lambda payload: "<html></html>"
pdf_tasks._discard_local = lambda path, flag: None
result = pdf_tasks.generate_invoice_pdf("job-r2", {"invoiceId": "INV-9", "customerName": "A", "totalAmount": 1}, 1)
check(result["storage_key"].startswith("private/") and fake.puts and fake.puts[-1][0] == "fixture-private",
      "worker invoice PDF lands in the private bucket")

fake.puts.clear()
priv = pdf_tasks.generate_astrology_report_pdf("job-r2", {"nativeName": "A"}, 1)
check(priv["storage_key"].startswith("private/astrology_reports/") and fake.puts == [("fixture-private", priv["storage_key"])],
      "worker private horoscope PDF lands in the private bucket")
fake.puts.clear()
pub = pdf_tasks.generate_astrology_report_pdf("job-r2p", {"nativeName": "A", "isPublicReport": True}, 1)
check(pub["storage_key"].startswith("public/") and fake.puts == [("fixture-public", pub["storage_key"])],
      "explicit public horoscope goes to the public bucket")

print(f"\n===== RESULT: {failures} failed =====")
sys.exit(1 if failures else 0)
