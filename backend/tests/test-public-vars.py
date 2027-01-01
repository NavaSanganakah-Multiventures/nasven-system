import base64
import hashlib
import json
import runpy
import unittest
from unittest.mock import patch

module = runpy.run_path("infrastructure/scripts/sync-public-vars.py")
validate_version = module["validate_version"]
read_version = module["read_version"]
SITE = "ACCOUNT_WIDGET_SITE_ID"
HOSTS = "TURNSTILE_HOSTNAMES"
PUBLIC = {SITE: "example-public-site-id", HOSTS: "account.nasven.com"}
PIN = hashlib.sha256(PUBLIC[SITE].encode()).hexdigest()
PATH = "/v1/projects/nasven/secrets/nasven-system-prod-github-vars/versions/3:access"


class TestValidation(unittest.TestCase):
    def setUp(self):
        self.raw = json.dumps(PUBLIC)
        self.calls = []

    def read(self, token, path):
        self.assertEqual(token, "mock")
        self.assertEqual(path, PATH)
        self.calls.append(path)
        return {"payload": {"data": base64.b64encode(self.raw.encode())}}

    def execute(self, version="3", pin=PIN):
        validate_version(version, pin, "mock", self.read)

    def test_valid(self):
        self.execute()
        self.assertEqual(self.calls, [PATH])

    def test_invalid_values(self):
        for field, value in [(HOSTS, "account.nasven.com.evil.test"), (SITE, 123),
                             ("TURNSTILE_SECRET_KEY", "invalid"), (SITE, "different-public-site-id")]:
            with self.subTest(field=field, value=value):
                self.raw = json.dumps({**PUBLIC, field: value})
                with self.assertRaises(ValueError):
                    self.execute()

    def test_invalid_json(self):
        for raw in ["{}", "[]", "not JSON",
                    self.raw[:-1] + ',"TURNSTILE_HOSTNAMES":"account.nasven.com"}']:
            with self.subTest(raw=raw):
                self.raw = raw
                with self.assertRaises(ValueError):
                    self.execute()

    def test_invalid_version_never_reads(self):
        for version in ["latest", "0", "../3", "3/other", ""]:
            with self.subTest(version=version):
                with self.assertRaises(ValueError):
                    self.execute(version=version)
        self.assertFalse(self.calls)

    def test_transport_is_google_get_only(self):
        with patch("http.client.HTTPSConnection") as connection:
            client = connection.return_value
            response = client.getresponse.return_value
            response.status = 200
            response.read.return_value = b"{}"
            self.assertEqual(read_version("mock", PATH), {})
            connection.assert_called_once_with("secretmanager.googleapis.com", timeout=15)
            client.request.assert_called_once_with(
                "GET", PATH, headers={"Authorization": "Bearer mock", "User-Agent": "NASVEN-config"})
            client.close.assert_called_once()

    def test_transport_rejects_failure(self):
        with patch("http.client.HTTPSConnection") as connection:
            client = connection.return_value
            client.getresponse.return_value.status = 403
            with self.assertRaises(RuntimeError):
                read_version("mock", PATH)
            client.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
